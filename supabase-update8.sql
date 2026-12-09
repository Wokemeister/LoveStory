-- Safe to run more than once. Sets up (or repairs) the call signalling table used for video-call ringing.
create table if not exists call_signals(
  id bigint generated always as identity primary key,
  from_id uuid not null references profiles on delete cascade,
  to_id uuid not null references profiles on delete cascade,
  kind text not null,
  payload jsonb not null,
  created_at timestamptz not null default now());
alter table call_signals drop constraint if exists call_signals_kind_check;
alter table call_signals add constraint call_signals_kind_check check (kind in ('offer','answer','ice','bye','ack'));
create index if not exists call_signals_to_idx on call_signals (to_id, id);
alter table call_signals enable row level security;
drop policy if exists "signals insert if matched" on call_signals;
create policy "signals insert if matched" on call_signals for insert to authenticated with check (
  from_id = auth.uid()
  and exists (select 1 from likes a join likes b on a.from_id = b.to_id and a.to_id = b.from_id
    where a.from_id = auth.uid() and a.to_id = call_signals.to_id)
  and not exists (select 1 from blocks k where (k.blocker_id = auth.uid() and k.blocked_id = call_signals.to_id)
    or (k.blocker_id = call_signals.to_id and k.blocked_id = auth.uid())));
drop policy if exists "signals read mine" on call_signals;
create policy "signals read mine" on call_signals for select to authenticated using (to_id = auth.uid());
drop policy if exists "signals delete mine" on call_signals;
create policy "signals delete mine" on call_signals for delete to authenticated using (to_id = auth.uid() or from_id = auth.uid());
grant select, insert, delete on public.call_signals to authenticated;
grant usage, select on all sequences in schema public to authenticated;
do $$ begin
  alter publication supabase_realtime add table call_signals;
exception when duplicate_object then null;
end $$;
