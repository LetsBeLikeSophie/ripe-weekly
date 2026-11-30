-- 11-30: 한 주 한도를 "실제로 받은 리포트 수(최근 7일)"로도 막는다
--   켜 둔 요일 수만 보면, 끄고 새로 만들 때마다 첫 리포트가 바로 나와서 한도를 넘을 수 있었다
--   실패한 리포트와 30분 넘게 멈춘 리포트는 세지 않는다 (다시 시도할 수 있게)
--   막는 곳: ripe-run (바로 만들기·다시 시도·예약 실행 모두), ripe-create (만들기 전에)
create or replace function ripe.week_received(uid uuid) returns int language sql stable security definer set search_path = ripe as $$
  select count(*)::int from ripe.reports
   where user_id = uid
     and started_at > now() - interval '7 days'
     and status <> 'failed'
     and not (status = 'running' and started_at < now() - interval '30 minutes')
     and (auth.uid() is null or uid = auth.uid())
$$;
revoke all on function ripe.week_received(uuid) from public, anon;
grant execute on function ripe.week_received(uuid) to authenticated;

create index if not exists reports_user_started_idx on ripe.reports (user_id, started_at desc);
