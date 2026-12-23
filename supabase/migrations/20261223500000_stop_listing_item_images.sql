-- Anyone could list every file in the items bucket, including images that are no
-- longer shown anywhere. Opening an image by its URL needs no policy, because
-- the bucket is public. Owners still need to see their own files to delete them.
--
-- Can be applied before or after deploying: the app never lists files.

drop policy "Users can view item images 1numdc_0" on storage.objects;

create policy "Users can see their own item image files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'items' and auth.uid() = owner);
