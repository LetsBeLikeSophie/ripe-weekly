-- 앱 의견 창구: 사용자가 남긴 글 (주간으로 모아 운영자에게 메일). 리포트 피드백(ripe.feedback)과는 별개
create table ripe.app_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  screen text,
  created_at timestamptz not null default now()
);
create index app_feedback_created_at_idx on ripe.app_feedback (created_at desc);

alter table ripe.app_feedback enable row level security;
create policy app_feedback_insert_own on ripe.app_feedback for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy app_feedback_select_own on ripe.app_feedback for select to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert on ripe.app_feedback to authenticated;
grant all on ripe.app_feedback to service_role;
