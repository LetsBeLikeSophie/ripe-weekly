-- 웹 결제(토스페이먼츠 카드 자동결제). 앱에서는 못 읽고 못 쓴다 (서버 함수 ripe-toss 만)
create table if not exists ripe.web_subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  billing_key text not null,
  plan text not null check (plan in ('basic', 'plus')),
  period text not null check (period in ('month', 'year')),
  amount int not null,
  status text not null default 'active' check (status in ('active', 'canceled', 'ended')),  -- canceled = 기간 끝나면 종료
  current_period_end timestamptz not null,
  card_label text,
  fail_count int not null default 0,
  last_attempt_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists ripe.web_payments (
  order_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null,
  period text not null,
  amount int not null,
  status text not null,          -- DONE / FAILED
  payment_key text,
  failure text,
  created_at timestamptz not null default now()
);
create index if not exists web_payments_user on ripe.web_payments (user_id, created_at desc);
alter table ripe.web_subscriptions enable row level security;
alter table ripe.web_payments enable row level security;
revoke all on ripe.web_subscriptions, ripe.web_payments from anon, authenticated;

-- 요금제 다시 맞추기: 구글 구독 + 웹 구독 중 살아 있는 가장 높은 것. 없으면 유료였던 사람만 expired (체험 중이면 그대로)
create or replace function ripe.refresh_plan(uid uuid) returns text language plpgsql set search_path = ripe, public as $$
declare best text;
begin
  select case when bool_or(p = 'plus') then 'plus' when bool_or(p = 'basic') then 'basic' end into best from (
    select case when product_id like 'ripe_plus_%' then 'plus' when product_id like 'ripe_basic_%' then 'basic' end p
      from ripe.play_subscriptions where user_id = uid and active and expires_at > now()
    union all
    select plan from ripe.web_subscriptions where user_id = uid and status in ('active', 'canceled') and current_period_end > now()
  ) s;
  if best is not null then update ripe.profiles set plan = best where user_id = uid;
  else update ripe.profiles set plan = 'expired' where user_id = uid and plan in ('basic', 'plus');
  end if;
  return best;
end $$;
revoke all on function ripe.refresh_plan(uuid) from public, anon, authenticated;

-- 갱신 결제: 한 시간마다 기간이 끝난 웹 구독을 결제하거나 끝낸다
select cron.schedule('ripe-toss-renew', '17 * * * *', $$select ripe.call_fn('ripe-toss', '{"renew": true}')$$);
