-- Currículos em PDF: bucket privado, 5 MB, somente PDF.
-- Caminho obrigatório: {user_id}/curriculo.pdf
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('curriculos', 'curriculos', false, 5242880, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['application/pdf'];

create policy "curriculo: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'curriculos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "curriculo: dono atualiza" on storage.objects for update to authenticated
  using (bucket_id = 'curriculos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'curriculos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "curriculo: dono ou admin lê" on storage.objects for select to authenticated
  using (bucket_id = 'curriculos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
create policy "curriculo: dono remove" on storage.objects for delete to authenticated
  using (bucket_id = 'curriculos' and (storage.foldername(name))[1] = (select auth.uid())::text);
