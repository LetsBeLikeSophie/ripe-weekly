-- 요금제 개편 (11-27): "한 주에 받는 리포트 수" 안에서 나눠 쓰기
--   체험 3 (플러스와 같게) · 베이직 1 · 플러스 3 · 프로 7
--   켜 둔 리포트들의 받는 요일 수를 다 더해서 상한을 넘으면 막는다 (3개×주1번, 1개×주3번 등 자유)
--   물어보기 상한(체험 30·베이직 10·플러스 30·프로 100)은 ripe-ask 함수에 있다

alter table ripe.profiles drop constraint profiles_plan_check;
alter table ripe.profiles add constraint profiles_plan_check check (plan in ('trial', 'basic', 'plus', 'pro', 'expired'));
alter table ripe.web_subscriptions drop constraint web_subscriptions_plan_check;
alter table ripe.web_subscriptions add constraint web_subscriptions_plan_check check (plan in ('basic', 'plus', 'pro'));

create or replace function ripe.week_limit(p text) returns int language sql immutable as $$
  select case p when 'pro' then 7 when 'plus' then 3 when 'trial' then 3 else 1 end
$$;
-- 예전 이름도 같은 값 (한 리포트가 쓸 수 있는 최대 = 주 전체 한도)
create or replace function ripe.days_limit(p text) returns int language sql immutable as $$ select ripe.week_limit(p) $$;

create or replace function ripe.cron_days(c text) returns int language sql immutable as $$
  select case when split_part(c, ' ', 5) = '*' then 7 else coalesce(array_length(string_to_array(split_part(c, ' ', 5), ','), 1), 0) end
$$;

create or replace function ripe.week_used(uid uuid, skip uuid) returns int language sql stable security definer set search_path = ripe as $$
  select coalesce(sum(ripe.cron_days(cron)), 0)::int from ripe.topics where user_id = uid and enabled and id is distinct from skip
$$;
revoke all on function ripe.week_used(uuid, uuid) from public, anon;

-- 켜거나, 요일을 바꾸거나, 새로 만들 때만 본다 (이름 바꾸기 등은 통과)
--  - 사용자가 넘기면 막는다 (앱도 같은 규칙으로 미리 막음)
--  - 서버가 만들 때는 남은 만큼만 요일을 남긴다
create or replace function ripe.check_week_quota() returns trigger language plpgsql set search_path = ripe, public as $$
declare
  plan text;
  max int;
  used int;
  dow text := split_part(new.cron, ' ', 5);
  days text[] := case when dow = '*' then array['1','2','3','4','5','6','0'] else string_to_array(dow, ',') end;
  n int := coalesce(array_length(days, 1), 0);
begin
  if not new.enabled then return new; end if;
  if tg_op = 'UPDATE' and old.enabled and new.cron is not distinct from old.cron then return new; end if;
  select p.plan into plan from ripe.profiles p where p.user_id = new.user_id;
  max := ripe.week_limit(coalesce(plan, 'trial'));
  used := ripe.week_used(new.user_id, new.id);
  if used + n <= max then return new; end if;
  if current_user in ('authenticated', 'anon') then
    raise exception 'week_limit' using errcode = 'P0001', hint = 'plan';
  end if;
  if max - used < 1 then raise exception 'week_limit' using errcode = 'P0001', hint = 'plan'; end if;
  new.cron := regexp_replace(new.cron, '\S+$', array_to_string(days[1:max - used], ','));
  return new;
end $$;

drop trigger if exists topics_check_cron_days on ripe.topics;
drop trigger if exists topics_check_enabled on ripe.topics;
drop trigger if exists topics_check_week on ripe.topics;
create trigger topics_check_week before insert or update of enabled, cron on ripe.topics
  for each row execute function ripe.check_week_quota();

-- 요금제가 내려가면(프로→베이직, 체험→베이직 등) 한도에 맞춘다: 먼저 만든 리포트부터 남기고, 넘치는 요일은 줄이고, 남는 게 없으면 끈다
create or replace function ripe.fit_plan(uid uuid) returns void language plpgsql security definer set search_path = ripe, public as $$
declare
  left_ int := ripe.week_limit(coalesce((select plan from ripe.profiles where user_id = uid), 'trial'));
  t record;
  days text[];
  n int;
  trim_id uuid;
  trim_n int;
begin
  -- 넘치는 리포트는 먼저 끄고, 걸친 리포트의 요일은 나중에 줄인다 (순서가 바뀌면 트리거가 막는다)
  for t in select id, cron from ripe.topics where user_id = uid and enabled order by created_at loop
    n := ripe.cron_days(t.cron);
    if left_ <= 0 then
      update ripe.topics set enabled = false where id = t.id;
    elsif n > left_ then
      trim_id := t.id; trim_n := left_; left_ := 0;
    else
      left_ := left_ - n;
    end if;
  end loop;
  if trim_id is not null then
    select cron into t from ripe.topics where id = trim_id;
    days := case when split_part(t.cron, ' ', 5) = '*' then array['1','2','3','4','5','6','0'] else string_to_array(split_part(t.cron, ' ', 5), ',') end;
    update ripe.topics set cron = regexp_replace(cron, '\S+$', array_to_string(days[1:trim_n], ',')) where id = trim_id;
  end if;
end $$;
revoke all on function ripe.fit_plan(uuid) from public, anon, authenticated;

create or replace function ripe.refresh_plan(uid uuid) returns text language plpgsql set search_path = ripe, public as $$
declare best text;
begin
  select case when bool_or(p = 'pro') then 'pro' when bool_or(p = 'plus') then 'plus' when bool_or(p = 'basic') then 'basic' end into best from (
    select case when product_id like 'ripe_pro_%' then 'pro' when product_id like 'ripe_plus_%' then 'plus' when product_id like 'ripe_basic_%' then 'basic' end p
      from ripe.play_subscriptions where user_id = uid and active and expires_at > now()
    union all
    select plan from ripe.web_subscriptions where user_id = uid and status in ('active', 'canceled') and current_period_end > now()
  ) s;
  if best is not null then update ripe.profiles set plan = best where user_id = uid;
  else update ripe.profiles set plan = 'expired' where user_id = uid and plan in ('basic', 'plus', 'pro');
  end if;
  perform ripe.fit_plan(uid);
  return best;
end $$;
revoke all on function ripe.refresh_plan(uuid) from public, anon, authenticated;

-- 예약 실행 대상에 프로 추가는 ripe-run 함수 쪽 (plan in (...))
