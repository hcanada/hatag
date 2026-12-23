-- Item images: who may upload what, and how many an Item has.
--
-- DO NOT apply this to prod until the app version that uploads to
-- `<user id>/<uuid>.<ext>` is deployed. The previous version uploads to the
-- bucket root, which this blocks. Existing files stay where they are.

update storage.buckets
set file_size_limit = 10 * 1024 * 1024,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'items';

drop policy "Enable insert for authenticated users only" on storage.objects;

create policy "Users can upload item images to their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'items'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Pages show the first image, so one Item without images breaks the Browse page for
-- everyone. NOT VALID: existing rows are not checked until they next change.
alter table public.items add constraint items_images_count_check
  check (coalesce(cardinality(images), 0) between 1 and 5) not valid;
