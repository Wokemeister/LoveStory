-- Run ONCE in Supabase SQL Editor. Adds private photos in chat.
alter table messages add column if not exists image_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 3000000, array['image/jpeg']) on conflict (id) do nothing;

create policy "chat photos read" on storage.objects for select to authenticated using (
  bucket_id = 'chat' and ((storage.foldername(name))[1] = auth.uid()::text or (storage.foldername(name))[2] = auth.uid()::text));
create policy "chat photos insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'chat' and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from likes a join likes b on a.from_id = b.to_id and a.to_id = b.from_id
    where a.from_id = auth.uid() and a.to_id::text = (storage.foldername(name))[2])
  and not exists (select 1 from blocks k where (k.blocker_id = auth.uid() and k.blocked_id::text = (storage.foldername(name))[2])
    or (k.blocker_id::text = (storage.foldername(name))[2] and k.blocked_id = auth.uid())));
create policy "chat photos delete own" on storage.objects for delete to authenticated using (
  bucket_id = 'chat' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy "messages insert if matched" on messages;
create policy "messages insert if matched" on messages for insert to authenticated with check (
  from_id = auth.uid()
  and exists (select 1 from likes a join likes b on a.from_id = b.to_id and a.to_id = b.from_id where a.from_id = auth.uid() and a.to_id = messages.to_id)
  and not exists (select 1 from blocks k where (k.blocker_id = auth.uid() and k.blocked_id = messages.to_id) or (k.blocker_id = messages.to_id and k.blocked_id = auth.uid()))
  and (image_path is null or image_path like auth.uid()::text || '/' || messages.to_id::text || '/%'));
