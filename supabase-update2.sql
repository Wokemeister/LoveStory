-- Run ONCE in Supabase SQL Editor. Adds richer profiles, admin tools and bans.
alter table profiles
  add column if not exists job text check (char_length(job) <= 60),
  add column if not exists education text check (char_length(education) <= 60),
  add column if not exists height int check (height between 120 and 230),
  add column if not exists children text check (char_length(children) <= 30),
  add column if not exists photos text[] default '{}';

create table admins(user_id uuid primary key references auth.users on delete cascade);
create table bans(user_id uuid primary key, created_at timestamptz default now());
alter table admins enable row level security;
alter table bans enable row level security;

create function is_admin() returns boolean language sql security definer stable set search_path = public
as $$ select exists (select 1 from admins where user_id = auth.uid()) $$;

create policy "admins read self" on admins for select to authenticated using (user_id = auth.uid());
create policy "bans read" on bans for select to authenticated using (user_id = auth.uid() or is_admin());
create policy "bans admin insert" on bans for insert to authenticated with check (is_admin());
create policy "bans admin update" on bans for update to authenticated using (is_admin()) with check (is_admin());
create policy "bans admin delete" on bans for delete to authenticated using (is_admin());
create policy "reports admin read" on reports for select to authenticated using (is_admin());
create policy "reports admin delete" on reports for delete to authenticated using (is_admin());
create policy "profiles admin read" on profiles for select to authenticated using (is_admin());
create policy "profiles admin delete" on profiles for delete to authenticated using (is_admin());
create policy "posts admin delete" on posts for delete to authenticated using (is_admin());

drop policy "profiles insert own" on profiles;
create policy "profiles insert own" on profiles for insert to authenticated
  with check (id = auth.uid() and not exists (select 1 from bans where user_id = auth.uid()));

-- THEN make yourself admin (replace the email with the one you signed up with, run this line alone):
-- insert into admins (user_id) select id from auth.users where email = 'YOUR-EMAIL@example.com';
