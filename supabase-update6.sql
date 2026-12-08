-- Run ONCE in Supabase SQL Editor. Adds the Love Stories tab.
create table stories(
  id bigint generated always as identity primary key,
  author_id uuid not null references profiles on delete cascade,
  partner_id uuid references profiles on delete set null,
  title text not null check (char_length(title) between 3 and 80),
  body text not null check (char_length(body) between 20 and 3000),
  photo_url text,
  together_since date,
  created_at timestamptz default now());
create table story_hearts(
  story_id bigint references stories on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (story_id, user_id));
alter table stories enable row level security;
alter table story_hearts enable row level security;
create policy "stories read" on stories for select to authenticated using (true);
create policy "stories insert own" on stories for insert to authenticated with check (
  author_id = auth.uid() and (partner_id is null or exists (
    select 1 from likes a join likes b on a.from_id = b.to_id and a.to_id = b.from_id
    where a.from_id = auth.uid() and a.to_id = stories.partner_id)));
create policy "stories delete own or admin" on stories for delete to authenticated using (author_id = auth.uid() or is_admin());
create policy "hearts read" on story_hearts for select to authenticated using (true);
create policy "hearts insert own" on story_hearts for insert to authenticated with check (user_id = auth.uid());
create policy "hearts delete own" on story_hearts for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.stories to authenticated;
grant select, insert, delete on public.story_hearts to authenticated;
grant usage, select on all sequences in schema public to authenticated;
