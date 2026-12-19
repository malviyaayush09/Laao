-- Storage buckets. Private buckets are read through short-lived signed URLs created by server code
-- after it checks the caller is a party; uploads to private buckets go through server actions.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('request-photos', 'request-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('chat-images', 'chat-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Avatars: owner writes under "<uid>/…"; anyone reads (public bucket).
create policy avatars_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- receipts, chat-images, request-photos: no authenticated policies → server (service role) only.

-- Realtime: chat messages and deal status changes (RLS applies to subscribers).
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.deals;
