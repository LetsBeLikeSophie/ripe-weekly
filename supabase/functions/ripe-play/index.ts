// ripe-play: 구글 플레이 구독을 RevenueCat 없이 직접 확인해서 profiles.plan 을 맞춘다.
//  - 앱이 결제 뒤 {purchase_token, product_id} 를 보내면: 구글에 물어보고 → 내 계정으로 산 것이 맞으면 저장·승인(acknowledge)·요금제 반영
//  - 예약 실행(x-cron-secret) {sync: true}: 저장된 구독을 모두 다시 물어봐서 갱신·해지·환불을 반영 (하루 한 번)
// 설정: RIPE_PLAY_SA_JSON = 구글 서비스 계정 JSON (Play Console 에서 이 앱 권한을 준 계정)
import { cors, isInternal, json, resolveUser, sql } from "../_shared/shared.ts";

const PKG = "dev.itssophie.ripeweekly";
const PRODUCTS = ["ripe_basic_month", "ripe_basic_year", "ripe_plus_month", "ripe_plus_year"];
const planOf = (pid: string) => (pid.startsWith("ripe_plus_") ? "plus" : pid.startsWith("ripe_basic_") ? "basic" : null);

// ---- 구글 접근 토큰 (서비스 계정 JWT, RS256) ----
let cached: { value: string; until: number } | null = null;
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = ""; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
async function accessToken() {
  if (cached && cached.until > Date.now() + 60_000) return cached.value;
  const raw = Deno.env.get("RIPE_PLAY_SA_JSON");
  if (!raw) throw new Error("RIPE_PLAY_SA_JSON 이 설정되지 않았어요");
  const sa = JSON.parse(raw);
  const pem = String(sa.private_key).replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const aud = sa.token_uri ?? "https://oauth2.googleapis.com/token";
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud, iat: now, exp: now + 3600,
  }))}`;
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const res = await fetch(aud, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${b64url(sig)}` }),
  });
  if (!res.ok) throw new Error(`구글 토큰 ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = await res.json();
  cached = { value: body.access_token, until: Date.now() + body.expires_in * 1000 };
  return cached.value;
}

const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}/purchases`;
async function getSub(token: string) {
  const res = await fetch(`${API}/subscriptionsv2/tokens/${encodeURIComponent(token)}`, { headers: { Authorization: `Bearer ${await accessToken()}` } });
  if (res.status === 404 || res.status === 410) return null; // 없는 영수증 / 오래전에 끝남
  if (!res.ok) throw new Error(`구글 구독 조회 ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return await res.json();
}
async function acknowledge(productId: string, token: string) {
  // 3일 안에 승인하지 않으면 구글이 자동 환불한다
  const res = await fetch(`${API}/subscriptions/${productId}/tokens/${encodeURIComponent(token)}:acknowledge`, {
    method: "POST", headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" }, body: "{}",
  });
  if (!res.ok && res.status !== 400) throw new Error(`구글 승인 ${res.status}: ${(await res.text()).slice(0, 200)}`); // 400 = 이미 승인됨
}

// 구글 답 → {product, expires, active}
function readSub(s: any) {
  const items = (s?.lineItems ?? []).filter((x: any) => PRODUCTS.includes(x.productId));
  const best = items.sort((a: any, b: any) => Date.parse(b.expiryTime ?? 0) - Date.parse(a.expiryTime ?? 0))[0];
  const expires = best?.expiryTime ? new Date(best.expiryTime) : null;
  const okState = ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"].includes(s?.subscriptionState);
  return { product: best?.productId ?? null, expires, state: s?.subscriptionState ?? "UNKNOWN", active: !!best && okState && !!expires && expires.getTime() > Date.now() };
}

// 이 사람의 지금 요금제: 살아 있는 구독 중 가장 높은 것. 없으면 유료였던 사람만 expired (체험 중이면 그대로)
async function applyPlan(userId: string) {
  const subs = await sql`select product_id from ripe.play_subscriptions where user_id = ${userId} and active and expires_at > now()`;
  const plans = subs.map((s: any) => planOf(s.product_id));
  const plan = plans.includes("plus") ? "plus" : plans.includes("basic") ? "basic" : null;
  if (plan) await sql`update ripe.profiles set plan = ${plan} where user_id = ${userId}`;
  else await sql`update ripe.profiles set plan = 'expired' where user_id = ${userId} and plan in ('basic','plus')`;
  return plan;
}

async function save(userId: string, token: string, s: any) {
  const r = readSub(s);
  await sql`insert into ripe.play_subscriptions (purchase_token, user_id, product_id, state, expires_at, active, checked_at)
    values (${token}, ${userId}, ${r.product}, ${r.state}, ${r.expires}, ${r.active}, now())
    on conflict (purchase_token) do update set product_id = excluded.product_id, state = excluded.state,
      expires_at = excluded.expires_at, active = excluded.active, checked_at = now()`;
  // 업그레이드·재구독이면 이전 영수증은 끝난 것으로
  if (s?.linkedPurchaseToken) await sql`update ripe.play_subscriptions set active = false where purchase_token = ${s.linkedPurchaseToken}`;
  return r;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));

    if (body.sync) {
      if (!(await isInternal(req))) return json({ error: "forbidden" }, 403);
      const rows = await sql`select purchase_token, user_id from ripe.play_subscriptions
        where active or expires_at > now() - interval '30 days' order by checked_at limit 200`;
      const users = new Set<string>();
      let failed = 0;
      for (const row of rows) {
        try { const s = await getSub(row.purchase_token); if (s) await save(row.user_id, row.purchase_token, s); else await sql`update ripe.play_subscriptions set active = false, checked_at = now() where purchase_token = ${row.purchase_token}`; users.add(row.user_id); }
        catch (e) { failed++; console.error("sync", e); }
      }
      for (const u of users) await applyPlan(u);
      return json({ checked: rows.length, failed });
    }

    const userId = await resolveUser(req, body);
    if (!userId) return json({ error: "로그인이 필요해요" }, 401);
    const token = String(body.purchase_token ?? "");
    const productId = String(body.product_id ?? "");
    if (!token || !PRODUCTS.includes(productId)) return json({ error: "결제 정보를 확인하지 못했어요" }, 400);

    const s = await getSub(token);
    if (!s) return json({ error: "결제를 찾지 못했어요" }, 404);
    // 다른 계정이 산 영수증을 가져다 쓰지 못하게: 결제할 때 넣은 계정 id 와 같아야 한다
    const owner = s.externalAccountIdentifiers?.obfuscatedExternalAccountId;
    if (owner && owner !== userId) return json({ error: "다른 계정에서 산 구독이에요" }, 403);
    const [taken] = await sql`select user_id from ripe.play_subscriptions where purchase_token = ${token}`;
    if (taken && taken.user_id !== userId) return json({ error: "다른 계정에서 산 구독이에요" }, 403);

    const r = await save(userId, token, s);
    if (r.active && s.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED") await acknowledge(r.product!, token);
    const plan = await applyPlan(userId);
    return json({ plan, active: r.active, expires_at: r.expires });
  } catch (e) {
    console.error(e);
    return json({ error: "결제를 확인하지 못했어요. 잠시 뒤에 다시 해 주세요" }, 500);
  }
});
