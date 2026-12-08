-- Run ONCE in Supabase SQL Editor. Adds location, consent record, "who liked me" realtime and real account deletion.
alter table profiles
  add column if not exists lat double precision,
  add column if not exists lon double precision,
  add column if not exists consent_at timestamptz;

alter publication supabase_realtime add table likes;

create or replace function delete_my_account() returns void language plpgsql security definer set search_path = public as $$
begin
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;
