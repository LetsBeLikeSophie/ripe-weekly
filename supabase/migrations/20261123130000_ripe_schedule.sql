-- 아직 적용 안 함: 사용자 확인 뒤 적용 (매 10분 리포트 예약 실행 + 하루 한 번 구독 재확인)

-- 예약 실행: 10분마다 시간이 된 리포트를 돌리고, 하루 한 번 구독 상태를 구글에 다시 묻는다
create or replace function ripe.call_fn(fn text, body jsonb) returns bigint language sql security definer set search_path = ripe, public as $$
  select net.http_post(
    url := 'https://ztxzqvnybiemgbhtrwiw.supabase.co/functions/v1/' || fn,
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'ripe_cron_secret')),
    body := body, timeout_milliseconds := 30000)
$$;
revoke all on function ripe.call_fn(text, jsonb) from public, anon, authenticated;
select cron.schedule('ripe-run-due', '*/10 * * * *', $$select ripe.call_fn('ripe-run', '{"due": true}')$$);
select cron.schedule('ripe-play-sync', '41 3 * * *', $$select ripe.call_fn('ripe-play', '{"sync": true}')$$);
