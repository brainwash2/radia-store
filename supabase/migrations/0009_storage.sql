insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do update set public = excluded.public;
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif'] where id = 'product-images';
insert into storage.buckets (id, name, public) values ('payment-proofs', 'payment-proofs', false) on conflict (id) do update set public = excluded.public;
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'] where id = 'payment-proofs';
create policy product_images_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'product-images');
create policy product_images_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_update on storage.objects for update to authenticated using (bucket_id = 'product-images' and public.is_admin()) with check (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());
create policy payment_proofs_admin_all on storage.objects for all to authenticated using (bucket_id = 'payment-proofs' and public.is_admin()) with check (bucket_id = 'payment-proofs' and public.is_admin());
