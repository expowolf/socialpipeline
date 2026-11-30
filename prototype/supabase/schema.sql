-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
create table if not exists public.posts (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  scheduled_at timestamptz,                         -- null = posted immediately
  draft        jsonb not null,                      -- { text, mediaKind, mediaUrl }
  platforms    text[] not null,
  status       text not null check (status in ('draft','scheduled','publishing','published','partial','failed','cancelled')),
  results      jsonb not null default '[]'::jsonb
);

-- Lets the scheduler find due posts quickly.
create index if not exists posts_due_idx on public.posts (scheduled_at) where status = 'scheduled';

-- Lock the table: with RLS on and no policies, the public "anon" key can't read
-- or write it. The app's server uses the service-role key, which bypasses RLS.
alter table public.posts enable row level security;

-- Public bucket for uploaded photos/videos. Public so Instagram/TikTok/etc. can
-- fetch them by URL when publishing. Paths start with a random UUID, so they
-- can't be guessed. 50 MB is the free-plan per-file cap.
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 52428800)
on conflict (id) do nothing;

-- MIGRATION for a table created before drafts existed (safe to re-run):
alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts add constraint posts_status_check
  check (status in ('draft','scheduled','publishing','published','partial','failed','cancelled'));

-- Small key/value table for app settings (alert de-duplication, health checks).
create table if not exists public.app_meta (
  key        text primary key,
  value      jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_meta enable row level security;
