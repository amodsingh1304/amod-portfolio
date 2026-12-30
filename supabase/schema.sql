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

-- Private messages between two accounts. Only the server reads or writes these tables; it checks that
-- the signed-in user is one of the two people. Deleting either account deletes the conversation.
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  -- The two people, always the smaller id first, so each pair has one conversation.
  user_a uuid not null references auth.users (id) on delete cascade,
  user_b uuid not null references auth.users (id) on delete cascade,
  started_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- The latest message, for the list.
  last_message_id bigint not null default 0,
  last_sender uuid,
  last_body text not null default '',
  last_message_at timestamptz not null default now(),
  -- How far each person has read.
  a_read_id bigint not null default 0,
  b_read_id bigint not null default 0,
  constraint conversations_pair unique (user_a, user_b),
  constraint conversations_order check (user_a < user_b)
);
create index if not exists conversations_user_b_idx on public.conversations (user_b);
create index if not exists conversations_started_idx on public.conversations (started_by, created_at);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null constraint messages_length check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages (conversation_id, id);
create index if not exists messages_sender_idx on public.messages (sender_id);
-- The message this one answers. Deleting that message only removes the quote.
alter table public.messages
  add column if not exists reply_to bigint references public.messages (id) on delete set null;
create index if not exists messages_reply_idx on public.messages (reply_to) where reply_to is not null;
-- The person who received it deleted it from their own inbox. The sender still has it.
alter table public.messages add column if not exists hidden boolean not null default false;
-- When its sender deleted it. Nobody sees it any more, but a report still has it for a week.
alter table public.messages add column if not exists deleted_at timestamptz;
create index if not exists messages_deleted_idx on public.messages (deleted_at) where deleted_at is not null;
-- If this table was deleted and made again, number on from what the conversations remember; starting
-- at 1 again would make new messages look older than ones already read.
select setval(pg_get_serial_sequence('public.messages', 'id'), latest.id)
  from (
    select max(greatest(last_message_id, a_read_id, b_read_id)) as id from public.conversations
  ) as latest
  where latest.id > 0 and not exists (select from public.messages);

create table if not exists public.message_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index if not exists message_blocks_blocked_idx on public.message_blocks (blocked_id);

-- Whether new people may write to someone. No row means yes.
create table if not exists public.message_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  accepts boolean not null default true
);

-- Row Level Security on, with no policies, and no rights for visitors or signed-in browsers at all.
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_blocks enable row level security;
alter table public.message_settings enable row level security;
revoke all on public.conversations, public.messages, public.message_blocks, public.message_settings
  from anon, authenticated;
grant select, insert, update, delete
  on public.conversations, public.messages, public.message_blocks, public.message_settings
  to service_role;

-- Make the API see the new tables right away.
notify pgrst, 'reload schema';
