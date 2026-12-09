-- ============================================================================
-- Migration: Playbook + Multi-Slot Cross-Platform Cadence
-- Adds:
--   1. Signature Series ('discovery', 'trust', 'authority') & Session Goal
--   2. Twice-daily video slots (slot_number 1 | 2) + Carousel tracking across
--      TikTok, Instagram, YouTube, X, Website
--   3. X Daily Takes Ledger (up to 50 posts/day)
--   4. Personal Voice Blueprint (5 anchor stories + positioning + primary platforms)
-- Run in Supabase SQL Editor.
-- ============================================================================

-- 1. Extend speaking_sessions
alter table speaking_sessions
  add column if not exists series_type text not null default 'discovery';

alter table speaking_sessions
  add column if not exists session_goal text not null default 'spark_curiosity';

alter table speaking_sessions
  add column if not exists x_takes_count int not null default 0;

alter table speaking_sessions
  add column if not exists x_takes jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'speaking_sessions_series_type_check') then
    alter table speaking_sessions
      add constraint speaking_sessions_series_type_check
      check (series_type in ('discovery', 'trust', 'authority'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'speaking_sessions_goal_check') then
    alter table speaking_sessions
      add constraint speaking_sessions_goal_check
      check (session_goal in ('explain_clearly', 'build_trust', 'share_conviction', 'spark_curiosity'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'speaking_sessions_x_takes_count_check') then
    alter table speaking_sessions
      add constraint speaking_sessions_x_takes_count_check
      check (x_takes_count between 0 and 50);
  end if;
end $$;

-- 2. Extend speaking_publications for Slot 1 & Slot 2 videos + Carousels across platforms
alter table speaking_publications
  add column if not exists slot_number int not null default 1;

alter table speaking_publications
  add column if not exists content_kind text not null default 'video';

-- Migrate legacy X / Website rows cleanly from default 'video' to 'carousel'
update speaking_publications
  set content_kind = 'carousel'
  where platform in ('x', 'website') and content_kind = 'video';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'speaking_publications_slot_number_check') then
    alter table speaking_publications
      add constraint speaking_publications_slot_number_check
      check (slot_number in (1, 2));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'speaking_publications_content_kind_check') then
    alter table speaking_publications
      add constraint speaking_publications_content_kind_check
      check (content_kind in ('video', 'carousel', 'post'));
  end if;
end $$;

-- Replace old (day_number, platform) unique key with (day_number, platform, slot_number, content_kind)
alter table speaking_publications
  drop constraint if exists speaking_publications_day_number_platform_key;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'speaking_publications_day_platform_slot_kind_key'
  ) then
    alter table speaking_publications
      add constraint speaking_publications_day_platform_slot_kind_key
      unique (day_number, platform, slot_number, content_kind);
  end if;
end $$;

-- 3. Extend site_videos so Slot 1, Slot 2, & Carousel sync cleanly without colliding
alter table site_videos
  add column if not exists speaking_slot_number int not null default 1;

alter table site_videos
  add column if not exists content_kind text not null default 'video';

-- 4. Voice & Story Blueprint (single-owner table)
create table if not exists speaking_voice_blueprint (
  id                  int primary key default 1 check (id = 1),
  positioning         text not null default 'Engineer. Writer. Builder.',
  target_audience     text not null default '',
  story_four_lines    text not null default '',
  industry_contrarian text not null default '',
  starting_point      text not null default '',
  anchor_stories      jsonb not null default '[]'::jsonb,
  primary_platforms   jsonb not null default '["tiktok","x"]'::jsonb,
  updated_at          timestamptz not null default now()
);

alter table speaking_voice_blueprint enable row level security;

drop policy if exists "speaking_voice_blueprint_owner" on speaking_voice_blueprint;
create policy "speaking_voice_blueprint_owner" on speaking_voice_blueprint
  for all
  using (coalesce(auth.jwt() ->> 'email', '') = 'info@michaelojekunle.dev')
  with check (coalesce(auth.jwt() ->> 'email', '') = 'info@michaelojekunle.dev');

-- 5. Shift programme dates to Mon Dec 14, 2026 -> Sat Mar 13, 2027
update speaking_programme
  set start_date = '2026-12-14',
      end_date = '2027-03-13'
  where id = '90-days-of-speaking';

-- Two-step shift prevents temporary unique collision on speaking_curriculum_days.date
update speaking_curriculum_days set date = date + 1000;
update speaking_curriculum_days set date = date '2026-12-14' + (day_number - 1);

notify pgrst, 'reload schema';
