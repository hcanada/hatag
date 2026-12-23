-- Tests who may upload to the items bucket, and how many images an Item has.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@test.local', '{"firstname":"ana","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@test.local', '{"firstname":"ben","lastname":"test"}');
insert into storage.buckets (id, name) values ('other', 'other');
insert into storage.objects (bucket_id, name, owner) values
  ('items', 'old-ana.jpg', '00000000-0000-0000-0000-00000000000a'),
  ('items', 'old-ben.jpg', '00000000-0000-0000-0000-00000000000b');

select is(file_size_limit, 10485760::bigint, 'the bucket refuses files over 10MB') from storage.buckets where id = 'items';
select is(allowed_mime_types, array['image/jpeg', 'image/png', 'image/webp'], 'the bucket takes only JPG, PNG and WebP')
from storage.buckets where id = 'items';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select results_eq(
  $$select name from storage.objects where name like 'old-%'$$, array['old-ana.jpg'],
  'a user can list only their own files');

select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('items', '00000000-0000-0000-0000-00000000000a/x.jpg')$$,
  'a user can upload to their own folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('items', '00000000-0000-0000-0000-00000000000b/x.jpg')$$,
  '42501', null, 'but not to another user''s folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('items', 'x.jpg')$$,
  '42501', null, 'and not to the bucket root');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('other', '00000000-0000-0000-0000-00000000000a/x.jpg')$$,
  '42501', null, 'and not to another bucket');

select throws_ok(
  $$insert into public.items (user_id, title) values ('00000000-0000-0000-0000-00000000000a', 'none')$$,
  '23514', null, 'an Item needs an image');
select throws_ok(
  $$insert into public.items (user_id, title, images) values ('00000000-0000-0000-0000-00000000000a', 'empty', '{}')$$,
  '23514', null, 'an empty list does not count');
select throws_ok(
  $$insert into public.items (user_id, title, images) values ('00000000-0000-0000-0000-00000000000a', 'six', '{1,2,3,4,5,6}')$$,
  '23514', null, 'an Item takes at most five images');
select lives_ok(
  $$insert into public.items (user_id, title, images) values ('00000000-0000-0000-0000-00000000000a', 'five', '{1,2,3,4,5}')$$,
  'five images are fine');
select throws_ok(
  $$update public.items set images = null where title = 'five'$$,
  '23514', null, 'an edit cannot remove every image');

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is((select count(*)::int from storage.objects), 0, 'a visitor cannot list files');
select is((select public from storage.buckets where id = 'items'), null, 'a visitor cannot read the bucket settings');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('items', 'x.jpg')$$,
  '42501', null, 'a visitor cannot upload');

select * from finish();
rollback;
