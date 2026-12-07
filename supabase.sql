-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
create table profiles(
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  age int not null check (age >= 18),
  city text, gender text, interested_in text, looking_for text,
  bio text check (char_length(bio) <= 240),
  interests text[] default '{}', emoji text default '💗', hue int default 340,
  created_at timestamptz default now());
create table likes(
  from_id uuid references profiles on delete cascade,
  to_id uuid references profiles on delete cascade,
  created_at timestamptz default now(),
  primary key (from_id, to_id), check (from_id <> to_id));
create table messages(
  id bigint generated always as identity primary key,
  from_id uuid references profiles on delete cascade,
  to_id uuid references profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz default now());
create table posts(
  id bigint generated always as identity primary key,
  author_id uuid references profiles on delete cascade,
  author_name text,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz default now());

alter table profiles enable row level security;
alter table likes enable row level security;
alter table messages enable row level security;
alter table posts enable row level security;

create policy "profiles read" on profiles for select to authenticated using (true);
create policy "profiles insert own" on profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles delete own" on profiles for delete to authenticated using (id = auth.uid());

-- people only see likes that involve them
create policy "likes read mine" on likes for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
create policy "likes insert own" on likes for insert to authenticated with check (from_id = auth.uid());
create policy "likes delete own" on likes for delete to authenticated using (from_id = auth.uid());

-- only the two people in a chat can read it, and only matched people can write
create policy "messages read mine" on messages for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
create policy "messages insert if matched" on messages for insert to authenticated with check (
  from_id = auth.uid() and exists (
    select 1 from likes a join likes b on a.from_id = b.to_id and a.to_id = b.from_id
    where a.from_id = auth.uid() and a.to_id = messages.to_id));

create policy "posts read" on posts for select to authenticated using (true);
create policy "posts insert own" on posts for insert to authenticated with check (author_id = auth.uid());
create policy "posts delete own" on posts for delete to authenticated using (author_id = auth.uid());
