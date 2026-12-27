-- Database and storage setup for the portfolio. Safe to run more than once
-- (Supabase dashboard → SQL Editor → paste → Run).

-- Legacy single-owner content (row 1). Kept so it can be copied into a user's portfolio below.
create table if not exists public.portfolio_content (
  id integer primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.portfolio_content
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists portfolio_content_touch on public.portfolio_content;
create trigger portfolio_content_touch
  before update on public.portfolio_content
  for each row execute function public.touch_updated_at();

-- Row Level Security on, with no policies: only the server (service-role key)
-- can read or write. The anon key, if ever exposed, gets nothing.
alter table public.portfolio_content enable row level security;

-- Storage: public-read buckets for uploads. The server also creates these on
-- first upload; creating them here sets the size and type limits up front.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('resume', 'resume', true, 4194304, array['application/pdf']),
  ('project-docs', 'project-docs', true, 4194304, array['application/pdf']),
  ('images', 'images', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Portfolios: one per user account (Supabase Auth). `data` is the same JSON as
-- portfolio_content row 1. Only the server (service-role key) reads or writes;
-- it checks that each change comes from the portfolio's owner.
create table if not exists public.portfolios (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  data jsonb not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint portfolios_username_format check (username ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$')
);

drop trigger if exists portfolios_touch on public.portfolios;
create trigger portfolios_touch
  before update on public.portfolios
  for each row execute function public.touch_updated_at();

create index if not exists portfolios_published_idx on public.portfolios (published) where published;

alter table public.portfolios enable row level security;

-- Moving the single-owner site over: after signing up and choosing a username,
-- copy the old content into your portfolio (replace 'your-username'):
--   update public.portfolios
--     set data = (select data from public.portfolio_content where id = 1), published = true
--     where username = 'your-username';

-- Make the API see the new table right away.
notify pgrst, 'reload schema';
