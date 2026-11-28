// ripe-toss: 웹 결제 (토스페이먼츠 카드 자동결제). 요금제(profiles.plan)는 여기서만 바꾼다.
//  - {authKey, customerKey, plan, period}: 카드 등록 뒤 돌아오면 빌링키 발급 → 첫 결제 → 구독 저장
//  - {status: true}: 내 웹 구독 상태 / {cancel: true}: 이번 기간 끝나면 해지 / {resume: true}: 해지 취소
//  - 예약 실행(x-cron-secret) {renew: true}: 기간 끝난 구독을 결제하거나 끝낸다 (한 시간마다)
// 설정: TOSS_SECRET_KEY = 토스페이먼츠 시크릿 키 (test_sk_ / live_sk_)
import { cors, isInternal, json, resolveUser, sql } from "../_shared/shared.ts";

const PRICE = { basic: { month: 3500, year: 35000 }, plus: { month: 5500, year: 55000 }, pro: { month: 12000, year: 120000 } } as const;
const NAME = { basic: "베이직", plus: "플러스", pro: "프로" } as const;
type Plan = keyof typeof PRICE;
type Period = "month" | "year";
const API = "https://api.tosspayments.com/v1/billing";

function auth() {
  const key = Deno.env.get("TOSS_SECRET_KEY");
  if (!key) throw new Error("TOSS_SECRET_KEY 이 설정되지 않았어요");
  return `Basic ${btoa(`${key}:`)}`;
}
async function toss(path: string, method: string, body?: unknown) {
  const res = await fetch(`${API}${path}`, {
    method, headers: { Authorization: auth(), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(65_000),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}
const orderId = (uid: string) => `ripe-${uid.slice(0, 8)}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
const addPeriod = (from: Date, period: Period) => {
  const d = new Date(from);
  if (period === "year") d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1);
  return d;
};

// 결제 한 번. 결과를 기록하고 성공 여부를 돌려준다
async function charge(uid: string, billingKey: string, plan: Plan, period: Period, email?: string | null) {
  const id = orderId(uid);
  const amount = PRICE[plan][period];
  const { ok, data } = await toss(`/${encodeURIComponent(billingKey)}`, "POST", {
    customerKey: uid, amount, orderId: id, orderName: `Ripe Weekly ${NAME[plan]} (${period === "year" ? "연간" : "월간"})`,
    ...(email ? { customerEmail: email } : {}),
  });
  const done = ok && data?.status === "DONE";
  await sql`insert into ripe.web_payments (order_id, user_id, plan, period, amount, status, payment_key, failure)
    values (${id}, ${uid}, ${plan}, ${period}, ${amount}, ${done ? "DONE" : "FAILED"}, ${data?.paymentKey ?? null},
      ${done ? null : `${data?.code ?? ""} ${data?.message ?? ""}`.trim() || "unknown"})`;
  return { done, amount, message: done ? null : (data?.message ?? "결제하지 못했어요") };
}

async function view(uid: string) {
  const [s] = await sql`select plan, period, amount, status, current_period_end, card_label from ripe.web_subscriptions where user_id = ${uid}`;
  return s ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));

    if (body.renew) {
      if (!(await isInternal(req))) return json({ error: "forbidden" }, 403);
      // 해지한 구독은 기간이 끝나면 종료
      const gone = await sql`update ripe.web_subscriptions set status = 'ended', updated_at = now()
        where status = 'canceled' and current_period_end <= now() returning user_id`;
      for (const r of gone) await sql`select ripe.refresh_plan(${r.user_id})`;
      if (!Deno.env.get("TOSS_SECRET_KEY")) return json({ ended: gone.length, charged: 0, failed: 0 });
      // 기간이 끝난 구독은 결제 (실패하면 하루 뒤 다시, 3번 실패하면 종료)
      const due = await sql`select s.*, u.email from ripe.web_subscriptions s join auth.users u on u.id = s.user_id
        where s.status = 'active' and s.current_period_end <= now()
          and (s.last_attempt_at is null or s.last_attempt_at < now() - interval '20 hours') limit 50`;
      let charged = 0, failed = 0;
      for (const s of due) {
        const r = await charge(s.user_id, s.billing_key, s.plan, s.period, s.email).catch(() => ({ done: false }));
        if (r.done) {
          charged++;
          await sql`update ripe.web_subscriptions set current_period_end = ${addPeriod(new Date(s.current_period_end), s.period)},
            fail_count = 0, last_attempt_at = now(), updated_at = now() where user_id = ${s.user_id}`;
        } else {
          failed++;
          await sql`update ripe.web_subscriptions set fail_count = fail_count + 1, last_attempt_at = now(), updated_at = now(),
            status = case when fail_count + 1 >= 3 then 'ended' else status end where user_id = ${s.user_id}`;
        }
        await sql`select ripe.refresh_plan(${s.user_id})`;
      }
      return json({ ended: gone.length, charged, failed });
    }

    const uid = await resolveUser(req, body);
    if (!uid) return json({ error: "로그인이 필요해요" }, 401);
    const [user] = await sql`select email, is_anonymous from auth.users where id = ${uid}`;
    if (!user || user.is_anonymous) return json({ error: "구독하려면 먼저 로그인해 주세요", code: "login" }, 401);

    if (body.status) return json({ sub: await view(uid), plan: await sql`select ripe.refresh_plan(${uid}) p`.then((r) => r[0].p) });

    if (body.cancel || body.resume) {
      const rows = body.cancel
        ? await sql`update ripe.web_subscriptions set status = 'canceled', updated_at = now() where user_id = ${uid} and status = 'active' returning user_id`
        : await sql`update ripe.web_subscriptions set status = 'active', fail_count = 0, updated_at = now() where user_id = ${uid} and status = 'canceled' and current_period_end > now() returning user_id`;
      if (!rows.length) return json({ error: "바꿀 구독이 없어요" }, 404);
      return json({ sub: await view(uid) });
    }

    // 카드 등록 뒤: 빌링키 발급 → 첫 결제
    const plan = body.plan as Plan, period = body.period as Period;
    if (!(plan in PRICE) || !["month", "year"].includes(period)) return json({ error: "요금제를 확인하지 못했어요" }, 400);
    if (String(body.customerKey ?? "") !== uid || !body.authKey) return json({ error: "카드 정보를 확인하지 못했어요" }, 400);

    const issued = await toss("/authorizations/issue", "POST", { authKey: String(body.authKey), customerKey: uid });
    if (!issued.ok || !issued.data?.billingKey) return json({ error: issued.data?.message ?? "카드를 등록하지 못했어요" }, 400);
    const billingKey: string = issued.data.billingKey;
    const card = issued.data.card;
    const cardLabel = card ? `${card.cardType ?? "카드"} ${String(card.number ?? "").slice(-4)}`.trim() : null;

    const r = await charge(uid, billingKey, plan, period, user.email);
    if (!r.done) {
      await toss(`/${encodeURIComponent(billingKey)}`, "DELETE").catch(() => {});
      return json({ error: r.message }, 402);
    }
    // 이전 웹 구독 카드는 지운다 (요금제를 바꾸면 새로 결제하고 새 기간 시작)
    const [old] = await sql`select billing_key from ripe.web_subscriptions where user_id = ${uid}`;
    if (old && old.billing_key !== billingKey) await toss(`/${encodeURIComponent(old.billing_key)}`, "DELETE").catch(() => {});
    await sql`insert into ripe.web_subscriptions (user_id, billing_key, plan, period, amount, status, current_period_end, card_label)
      values (${uid}, ${billingKey}, ${plan}, ${period}, ${r.amount}, 'active', ${addPeriod(new Date(), period)}, ${cardLabel})
      on conflict (user_id) do update set billing_key = excluded.billing_key, plan = excluded.plan, period = excluded.period,
        amount = excluded.amount, status = 'active', current_period_end = excluded.current_period_end,
        card_label = excluded.card_label, fail_count = 0, last_attempt_at = null, updated_at = now()`;
    const now = await sql`select ripe.refresh_plan(${uid}) p`;
    return json({ plan: now[0].p, sub: await view(uid) });
  } catch (e) {
    console.error(e);
    return json({ error: "결제를 처리하지 못했어요. 잠시 뒤에 다시 해 주세요" }, 500);
  }
});
