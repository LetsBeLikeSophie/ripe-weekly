-- 받는 요일 수는 요금제별 상한: 체험·베이직 주 1번, 플러스 주 2번
--  - 사용자가 앱에서 넘게 고르면 막는다 (앱도 같은 규칙으로 미리 막음)
--  - 서버가 만들거나 고칠 때(리포트 생성, 예약 실행 뒤 다음 시각 저장, 요금제를 내린 뒤)는 앞쪽 요일만 남긴다
create or replace function ripe.days_limit(p text) returns int language sql immutable as $$
  select case when p = 'plus' then 2 else 1 end
$$;

create or replace function ripe.check_cron_days() returns trigger language plpgsql set search_path = ripe, public as $$
declare
  dow text := split_part(new.cron, ' ', 5);
  days text[] := case when dow = '*' then array['1','2','3','4','5','6','0'] else string_to_array(dow, ',') end;
  plan text;
  max int;
begin
  select p.plan into plan from ripe.profiles p where p.user_id = new.user_id;
  max := ripe.days_limit(coalesce(plan, 'trial'));
  if coalesce(array_length(days, 1), 0) <= max then return new; end if;
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'UPDATE' and new.cron is not distinct from old.cron then return new; end if;
    raise exception 'days_limit' using errcode = 'P0001', hint = 'plan';
  end if;
  new.cron := regexp_replace(new.cron, '\S+$', array_to_string(days[1:max], ','));
  return new;
end $$;

drop trigger if exists topics_check_cron_days on ripe.topics;
create trigger topics_check_cron_days before insert or update on ripe.topics
  for each row execute function ripe.check_cron_days();
