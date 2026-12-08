-- =====================================================================
--  Math library — Supabase database setup
--  Paste this whole file in Supabase: SQL Editor -> New query -> Run.
--  It is safe to run it more than once.
-- =====================================================================

-- 1) Admins: the accounts that may upload and delete files.
--    Nobody can read or change this table through the public API
--    (RLS on, no policies). You manage it only from the SQL editor.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- 2) is_admin(): true only for a logged-in user listed in public.admins.
--    Used by the RLS policies below AND by the Cloudflare Worker.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 3) Documents: one row per PDF. The PDF itself lives in Cloudflare R2
--    under file_key; this table only keeps its description.
create table if not exists public.documents (
  id          bigint generated always as identity primary key,
  title       text   not null check (char_length(title) between 3 and 200),
  level       text   not null check (level in ('1', '2', '3')),
  branch      text   not null check (char_length(branch) between 2 and 80),
  type        text   not null check (type in ('summary', 'series', 'test', 'exam', 'bac')),
  file_key    text   not null unique check (file_key ~ '^docs/[0-9a-f-]{36}\.pdf$'),
  file_name   text   not null check (char_length(file_name) <= 200),
  size_bytes  bigint not null default 0 check (size_bytes >= 0),
  created_at  timestamptz not null default now()
);
create index if not exists documents_created_at_idx on public.documents (created_at desc);
alter table public.documents enable row level security;

-- Everyone (students, not logged in) can read the list.
drop policy if exists "documents: anyone can read" on public.documents;
create policy "documents: anyone can read"
  on public.documents for select
  to anon, authenticated
  using (true);

-- Only an admin can add, change or delete.
drop policy if exists "documents: admin can insert" on public.documents;
create policy "documents: admin can insert"
  on public.documents for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "documents: admin can update" on public.documents;
create policy "documents: admin can update"
  on public.documents for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "documents: admin can delete" on public.documents;
create policy "documents: admin can delete"
  on public.documents for delete
  to authenticated
  using ((select public.is_admin()));

grant select on public.documents to anon, authenticated;
grant insert, update, delete on public.documents to authenticated;

-- =====================================================================
-- 4) LAST STEP — make your own account an admin.
--    First create your user in: Authentication -> Users -> Add user.
--    Then replace the email below with yours and run ONLY this line:
--
-- insert into public.admins (user_id)
--   select id from auth.users where email = 'YOUR_EMAIL_HERE'
--   on conflict do nothing;
-- =====================================================================
