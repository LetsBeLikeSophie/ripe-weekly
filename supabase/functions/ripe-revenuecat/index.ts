// RevenueCat 웹훅: 구독 이벤트가 오면 RevenueCat에 그 사람의 현재 구독을 다시 물어 profiles.plan 을 맞춘다.
// 이벤트 종류별로 따로 처리하지 않고 "지금 상태"로 덮어써서, 순서가 뒤바뀌거나 중복으로 와도 결과가 같다.
// 설정: RIPE_REVENUECAT_WEBHOOK_AUTH (대시보드 웹훅 Authorization 값), RIPE_REVENUECAT_SECRET_KEY (sk_ 비밀 키)
// 공용 코드에 기대지 않고 혼자 돌게 한다 (DB 연결·응답만 필요)
import postgres from "https://deno.land/x/postgresjs@v3.4.5/mod.js";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// 상품 id → 요금제. 구글 플레이는 "ripe_plus_month:기본요금제" 꼴로 온다
function planOf(productId: string): "basic" | "plus" | null {
  if (productId.startsWith("ripe_plus_")) return "plus";
  if (productId.startsWith("ripe_basic_")) return "basic";
  return null;
}

async function currentPlan(userId: string): Promise<"basic" | "plus" | null> {
  const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${Deno.env.get("RIPE_REVENUECAT_SECRET_KEY")}` },
  });
  if (!res.ok) throw new Error(`RevenueCat ${res.status}`);
  const subs = (await res.json())?.subscriber?.subscriptions ?? {};
  const now = Date.now();
  let best: "basic" | "plus" | null = null;
  for (const [pid, s] of Object.entries<any>(subs)) {
    const active = !s.refunded_at && (!s.expires_date || Date.parse(s.expires_date) > now);
    const p = active ? planOf(pid) : null;
    if (p === "plus") best = "plus";
    else if (p === "basic" && best === null) best = "basic";
  }
  return best;
}

async function sync(userId: string) {
  const plan = await currentPlan(userId);
  if (plan) {
    await sql`update ripe.profiles set plan = ${plan} where user_id = ${userId}`;
  } else {
    // 유료였는데 끝났으면 expired. 체험 중인 사람은 그대로 둔다
    await sql`update ripe.profiles set plan = 'expired' where user_id = ${userId} and plan in ('basic','plus')`;
  }
  return plan;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const want = Deno.env.get("RIPE_REVENUECAT_WEBHOOK_AUTH") ?? "";
  if (!want || !same(req.headers.get("Authorization") ?? "", want)) return json({ error: "unauthorized" }, 401);
  try {
    const ev = (await req.json())?.event ?? {};
    const ids = new Set<string>(
      [ev.app_user_id, ev.original_app_user_id, ...(ev.aliases ?? []), ...(ev.transferred_from ?? []), ...(ev.transferred_to ?? [])]
        .filter((x: unknown) => typeof x === "string" && UUID.test(x)),
    );
    const out: Record<string, string | null> = {};
    for (const id of ids) out[id] = await sync(id);
    return json({ ok: true, type: ev.type ?? null, synced: out });
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error)?.message ?? e) }, 500); // 500이면 RevenueCat이 다시 보낸다
  }
});
