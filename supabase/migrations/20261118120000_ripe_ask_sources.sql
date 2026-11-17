-- 물어보기 답에 붙는 웹 검색 출처 [{title, url}]
alter table ripe.ask_messages add column if not exists sources jsonb;

-- 말로 고치기: 지시문과 함께 요약 태그도 판마다 남겨 되돌릴 때 같이 돌린다
alter table ripe.fix_previews add column if not exists summary_tags text[];
alter table ripe.prompt_versions add column if not exists summary_tags text[];
-- 지금까지는 고쳐도 태그가 안 바뀌었으므로 기존 판은 현재 태그와 같다
update ripe.prompt_versions v set summary_tags = t.summary_tags from ripe.topics t where t.id = v.topic_id and v.summary_tags is null;
