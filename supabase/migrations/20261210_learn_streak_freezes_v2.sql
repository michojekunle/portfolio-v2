-- ============================================================
-- Streak freezes v2 + Streak Calendar support for French & Spanish Daily.
-- 1. New learners start at 0 freezes so completing 2 days in a row fills +1,
--    next 2 days fills +1 more (cap 2 from 2-day runs), and each Perfect Week
--    (Mon-Sun 7/7) fills +1 bonus freeze up to 5 max.
-- 2. Store frozen_dates (date[]) so the Streak Calendar distinguishes days
--    protected by a freeze from missed or completed days.
-- Run in Supabase SQL editor after 20261130_learn_tracks.sql.
-- ============================================================

alter table french_user_streaks
  alter column streak_freezes set default 0,
  add column if not exists frozen_dates date[] not null default '{}';

alter table spanish_user_streaks
  alter column streak_freezes set default 0,
  add column if not exists frozen_dates date[] not null default '{}';

notify pgrst, 'reload schema';
