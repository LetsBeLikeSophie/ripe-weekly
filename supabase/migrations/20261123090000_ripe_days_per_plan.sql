-- 받는 요일 수는 요금제별 상한: 체험·베이직 주 1번, 플러스 주 2번 (앱을 거치지 않아도 서버에서 막는다)
create or replace function ripe.days_limit(p text) returns int language sql immutable as $$
  select case when p = 'plus' then 2 else 1 end
$$;

create or replace function ripe.check_cron_days() returns trigger language plpgsql set search_path = ripe, public as $$
declare
  dow text := split_part(new.cron, ' ', 5);
  n int := case when dow = '*' then 7 else coalesce(array_length(string_to_array(dow, ','), 1), 0) end;
  plan text;
begin
  if tg_op = 'UPDATE' and new.cron is not distinct from old.cron then return new; end if;
  if current_user not in ('authenticated', 'anon') then return new; end if;
  select p.plan into plan from ripe.profiles p where p.user_id = new.user_id;
  if n > ripe.days_limit(coalesce(plan, 'trial')) then
    raise exception 'days_limit' using errcode = 'P0001', hint = 'plan';
  end if;
  return new;
end $$;

drop trigger if exists topics_check_cron_days on ripe.topics;
create trigger topics_check_cron_days before insert or update of cron on ripe.topics
  for each row execute function ripe.check_cron_days();
