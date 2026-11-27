-- 트리거(사용자 권한으로 돎)가 week_used 를 부를 수 있게. 다른 사람 것은 0으로 나온다
create or replace function ripe.week_used(uid uuid, skip uuid) returns int language sql stable security definer set search_path = ripe as $$
  select coalesce(sum(ripe.cron_days(cron)), 0)::int from ripe.topics
   where user_id = uid and enabled and id is distinct from skip and (auth.uid() is null or uid = auth.uid())
$$;
grant execute on function ripe.week_used(uuid, uuid) to authenticated;
