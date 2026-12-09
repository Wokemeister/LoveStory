-- Run ONCE in Supabase SQL Editor. Makes video-call ringing reliable (stored call signals).
create table call_signals(
  id bigint generated always as identity primary key,
  from_id uuid not null references profiles on delete cascade,
  to_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('offer','answer','ice','bye')),
  payload jsonb not null,
  created_at timestamptz not null default now());
create index on call_signals (to_id, id);
alter table call_signals enable row level security;
create policy "signals insert if matched" on call_signals for insert to authenticated with check (
  from_id = auth.uid()
  and exists (select 1 from likes a join likes b on a.from_id = b.to_id and a.to_id = b.from_id
    where a.from_id = auth.uid() and a.to_id = call_signals.to_id)
  and not exists (select 1 from blocks k where (k.blocker_id = auth.uid() and k.blocked_id = call_signals.to_id)
    or (k.blocker_id = call_signals.to_id and k.blocked_id = auth.uid())));
create policy "signals read mine" on call_signals for select to authenticated using (to_id = auth.uid());
create policy "signals delete mine" on call_signals for delete to authenticated using (to_id = auth.uid() or from_id = auth.uid());
grant select, insert, delete on public.call_signals to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter publication supabase_realtime add table call_signals;
