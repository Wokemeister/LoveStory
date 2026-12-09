-- Run ONCE in Supabase SQL Editor. Adds Captions: photo/video messages that can disappear after viewing or be saved.
alter table messages add column if not exists media_type text check (media_type in ('photo','video'));
alter table messages add column if not exists disappear boolean not null default false;
alter table messages add column if not exists opened_at timestamptz;
grant update (read_at, opened_at) on public.messages to authenticated;
grant delete on public.messages to authenticated;
drop policy if exists "messages unsend own caption" on messages;
create policy "messages unsend own caption" on messages for delete to authenticated using (from_id = auth.uid() and media_type is not null);

update storage.buckets set file_size_limit = 20971520, allowed_mime_types = array['image/jpeg','video/mp4','video/webm'] where id = 'chat';
drop policy if exists "chat media delete by recipient" on storage.objects;
create policy "chat media delete by recipient" on storage.objects for delete to authenticated using (
  bucket_id = 'chat' and (storage.foldername(name))[2] = auth.uid()::text
  and exists (select 1 from public.messages m where m.image_path = name and m.to_id = auth.uid() and m.disappear and m.opened_at is not null));
