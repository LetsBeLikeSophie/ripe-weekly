-- 결제 규칙
-- 1) 체험: 카드 없이 7일. 비공개 테스트 동안은 끄고(아무도 안 끝남), 정식 출시 때 한 번 켠다:
--      select ripe.set_trial_expiry(true);   → 지금 체험 중인 사람은 켠 때부터 7일, 새 가입자는 가입부터 7일
-- 2) 켜 둔 리포트 수 상한: 체험·베이직 1개, 플러스 3개 (사용자가 켜려 하면 막는다)

create table if not exists ripe.app_config (key text primary key, value jsonb not null);
alter table ripe.app_config enable row level security; -- 정책 없음: 앱에서 못 읽고 못 쓴다
insert into ripe.app_config values ('trial_expiry', 'false') on conflict (key) do nothing;

create or replace function ripe.trial_expiry_on() returns boolean language sql stable security definer set search_path = ripe as $$
  select coalesce((select value::text::boolean from ripe.app_config where key = 'trial_expiry'), false)
$$;

-- 새 가입자: 체험 끝나는 날 (켜져 있을 때만. 꺼져 있으면 비워 두어 "체험 N일 남음"도 안 보인다)
create or replace function ripe.profiles_trial_start() returns trigger language plpgsql security definer set search_path = ripe as $$
begin
  new.plan := 'trial';
  new.trial_ends_at := case when ripe.trial_expiry_on() then now() + interval '7 days' else null end;
  return new;
end $$;
drop trigger if exists profiles_trial_start on ripe.profiles;
create trigger profiles_trial_start before insert on ripe.profiles for each row execute function ripe.profiles_trial_start();

-- 출시 때 켜기 (끄면 날짜를 지워 아무도 안 끝난다)
create or replace function ripe.set_trial_expiry(on_ boolean) returns int language plpgsql security definer set search_path = ripe as $$
declare n int;
begin
  insert into ripe.app_config values ('trial_expiry', to_jsonb(on_)) on conflict (key) do update set value = excluded.value;
  if on_ then
    update ripe.profiles set trial_ends_at = now() + interval '7 days' where plan = 'trial' and trial_ends_at is null;
  else
    update ripe.profiles set trial_ends_at = null where plan = 'trial';
  end if;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function ripe.set_trial_expiry(boolean) from public, anon, authenticated;

-- 끝난 체험 → expired (한 시간마다)
create or replace function ripe.expire_trials() returns int language plpgsql security definer set search_path = ripe as $$
declare n int;
begin
  if not ripe.trial_expiry_on() then return 0; end if;
  update ripe.profiles set plan = 'expired' where plan = 'trial' and trial_ends_at < now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function ripe.expire_trials() from public, anon, authenticated;
select cron.schedule('ripe-expire-trials', '23 * * * *', 'select ripe.expire_trials()');

-- 켜 둔 리포트 수 상한
create or replace function ripe.topics_limit() returns int language sql stable security definer set search_path = ripe as $$
  select case when (select plan from ripe.profiles where user_id = auth.uid()) = 'plus' then 3 else 1 end
$$;
create or replace function ripe.check_topic_enabled() returns trigger language plpgsql set search_path = ripe, public as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if new.enabled and not old.enabled
     and (select count(*) from ripe.topics where user_id = new.user_id and enabled and id <> new.id) >= ripe.topics_limit() then
    raise exception 'topic_limit' using errcode = 'P0001', hint = 'plan';
  end if;
  return new;
end $$;
drop trigger if exists topics_check_enabled on ripe.topics;
create trigger topics_check_enabled before update of enabled on ripe.topics for each row execute function ripe.check_topic_enabled();
