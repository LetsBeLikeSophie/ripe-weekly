-- 리포트 피드백 칩을 다시 눌러 끄면 지운다 (아직 반영 전인 것만)
grant delete on ripe.feedback to authenticated;
create policy feedback_delete_own on ripe.feedback for delete to authenticated
  using ((select auth.uid()) = user_id and not applied);
