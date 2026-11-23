-- 구글 플레이 구독(RevenueCat 없이): 영수증별 상태. 앱에서는 못 읽고 못 쓴다 (서버 함수 ripe-play 만)
create table if not exists ripe.play_subscriptions (
  purchase_token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text,
  state text,
  expires_at timestamptz,
  active boolean not null default false,
  checked_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists play_subscriptions_user on ripe.play_subscriptions (user_id);
