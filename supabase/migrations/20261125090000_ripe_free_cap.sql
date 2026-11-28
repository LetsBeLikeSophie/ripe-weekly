-- 무료(체험) 사용자 AI 비용 월 상한. 이번 달(UTC) 체험 사용자 비용 합이 상한을 넘으면
-- 체험 사용자의 새 리포트·물어보기를 멈춘다 (유료는 그대로). 다음 달 1일에 다시 열린다.
-- 상한 바꾸기: update ripe.app_config set value = '10' where key = 'free_cap_usd';
insert into ripe.app_config values ('free_cap_usd', '7') on conflict (key) do nothing; -- 약 1만 원

create or replace function ripe.free_spend_month() returns numeric language sql stable security definer set search_path = ripe as $$
  with free as (select user_id from ripe.profiles where plan = 'trial'),
       m as (select date_trunc('month', now() at time zone 'utc') at time zone 'utc' as t)
  select coalesce((select sum(cost_usd) from ripe.reports r, m where r.user_id in (select user_id from free) and r.finished_at >= m.t), 0)
       + coalesce((select sum(cost_usd) from ripe.ask_messages a, m where a.user_id in (select user_id from free) and a.created_at >= m.t), 0)
       + coalesce((select sum((props->>'cost_usd')::numeric) from ripe.events e, m where e.user_id in (select user_id from free) and e.created_at >= m.t and props ? 'cost_usd'), 0)
$$;

create or replace function ripe.free_cap_reached() returns boolean language sql stable security definer set search_path = ripe as $$
  select ripe.free_spend_month() >= coalesce((select value::text::numeric from ripe.app_config where key = 'free_cap_usd'), 7)
$$;

revoke all on function ripe.free_spend_month() from public, anon, authenticated;
revoke all on function ripe.free_cap_reached() from public, anon, authenticated;
