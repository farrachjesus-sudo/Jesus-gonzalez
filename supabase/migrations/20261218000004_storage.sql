-- =====================================================================
-- FARRACH PERFORMANCE · Almacenamiento (fotografías y vídeos)
-- Todos los buckets son PRIVADOS: los archivos se sirven con URLs
-- firmadas de corta duración.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('exercise-media', 'exercise-media', false, 104857600,
   array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']),
  ('progress-photos', 'progress-photos', false, 10485760,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Multimedia de ejercicios y rutinas: lectura para clientes activos, escritura solo admin
create policy exercise_media_read on storage.objects for select to authenticated
  using (bucket_id = 'exercise-media' and (public.is_admin() or public.is_active_client()));
create policy exercise_media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'exercise-media' and public.is_admin());
create policy exercise_media_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'exercise-media' and public.is_admin())
  with check (bucket_id = 'exercise-media' and public.is_admin());
create policy exercise_media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'exercise-media' and public.is_admin());

-- Fotos de progreso: carpeta = id del cliente. Solo el cliente y el admin.
create policy progress_photos_read_obj on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (
    public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));
create policy progress_photos_insert_obj on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_active_client());
create policy progress_photos_delete_obj on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (
    public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text));
