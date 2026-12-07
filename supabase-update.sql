-- Run ONCE in Supabase SQL Editor (after supabase.sql). Adds photos, report/block, unread and instant chat.
alter table profiles add column if not exists photo_url text;
alter table messages add column if not exists read_at timestamptz;

-- Photos (public bucket, JPEG only, max 2 MB, each person writes only their own folder)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2000000, array['image/jpeg']) on conflict (id) do nothing;
create policy "avatars read" on storage.objects for select using (bucket_id = 'avatars');
create policy "avatars insert own" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars update own" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars delete own" on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Block and report
create table blocks(
  blocker_id uuid references profiles on delete cascade,
  blocked_id uuid references profiles on delete cascade,
  created_at timestamptz default now(),
  primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id));
create table reports(
  id bigint generated always as identity primary key,
  reporter_id uuid references profiles on delete set null,
  reported_id uuid references profiles on delete set null,
  reason text check (char_length(reason) <= 300),
  created_at timestamptz default now());
alter table blocks enable row level security;
alter table reports enable row level security;
create policy "blocks read mine" on blocks for select to authenticated using (blocker_id = auth.uid() or blocked_id = auth.uid());
create policy "blocks insert own" on blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "blocks delete own" on blocks for delete to authenticated using (blocker_id = auth.uid());
create policy "reports insert own" on reports for insert to authenticated with check (reporter_id = auth.uid());
-- (nobody can read reports in the app: review them in Supabase, Table Editor, reports)

-- Blocked people cannot see each other or message each other
drop policy "profiles read" on profiles;
create policy "profiles read" on profiles for select to authenticated using (
  not exists (select 1 from blocks b where (b.blocker_id = auth.uid() and b.blocked_id = profiles.id) or (b.blocked_id = auth.uid() and b.blocker_id = profiles.id)));
drop policy "messages insert if matched" on messages;
create policy "messages insert if matched" on messages for insert to authenticated with check (
  from_id = auth.uid()
  and exists (select 1 from likes a join likes b on a.from_id = b.to_id and a.to_id = b.from_id where a.from_id = auth.uid() and a.to_id = messages.to_id)
  and not exists (select 1 from blocks k where (k.blocker_id = auth.uid() and k.blocked_id = messages.to_id) or (k.blocker_id = messages.to_id and k.blocked_id = auth.uid())));

-- Unread badges: the receiver may only change read_at
create policy "messages mark read" on messages for update to authenticated using (to_id = auth.uid()) with check (to_id = auth.uid());
revoke update on messages from authenticated;
grant update (read_at) on messages to authenticated;

-- Instant chat
alter publication supabase_realtime add table messages;
