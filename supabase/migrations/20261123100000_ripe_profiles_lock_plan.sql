-- 요금제·체험 기간은 서버만 정한다: 사용자는 처음 만들 때도 plan, trial_ends_at 을 못 쓴다 (기본값=체험)
revoke insert on ripe.profiles from authenticated, anon;
grant insert (user_id, timezone, language, country, channels) on ripe.profiles to authenticated;
