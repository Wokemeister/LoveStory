-- Run ONCE in Supabase SQL Editor. Adds social media links (private to matches by default).
create table socials(
  user_id uuid primary key references profiles on delete cascade,
  links jsonb not null default '{}',
  public boolean not null default false);
alter table socials enable row level security;
create policy "socials read" on socials for select to authenticated using (
  user_id = auth.uid() or public or exists (
    select 1 from likes a join likes b on a.from_id = b.to_id and a.to_id = b.from_id
    where a.from_id = auth.uid() and a.to_id = socials.user_id));
create policy "socials insert own" on socials for insert to authenticated with check (user_id = auth.uid());
create policy "socials update own" on socials for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "socials delete own" on socials for delete to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.socials to authenticated;
