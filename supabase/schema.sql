-- Database and storage setup for the portfolio. Safe to run more than once
-- (Supabase dashboard → SQL Editor → paste → Run).

-- Content: a single row (id = 1) holding the whole portfolio as JSON.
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
