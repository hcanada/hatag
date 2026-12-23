-- Tests that clients cannot change a status except through the functions
-- (ADR 0001), and can still write an Item's descriptive fields.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'owner@test.local', '{"firstname":"owner","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ana@test.local', '{"firstname":"ana","lastname":"test"}');
insert into public.items (id, user_id, title, images) values
  (9001, '00000000-0000-0000-0000-00000000000a', 'chair', '{x.jpg}');
insert into public.claims (id, item_id, user_id, status) overriding system value values
  (9101, 9001, '00000000-0000-0000-0000-00000000000b', 'pending');

-- The Owner
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$update public.items set status = 'claimed' where id = 9001$$, '42501', null, 'cannot write items.status');
select hasnt_column('public', 'items', 'claimed_by', 'an Item does not say who it is for, because everyone can read it');
select throws_ok($$update public.items set deleted_at = now() where id = 9001$$, '42501', null, 'cannot write items.deleted_at');
select throws_ok($$update public.items set user_id = user_id where id = 9001$$, '42501', null, 'cannot write items.user_id');
select throws_ok($$delete from public.items where id = 9001$$, '42501', null, 'cannot delete an Item row');
select throws_ok(
  $$insert into public.items (user_id, title, status) values ('00000000-0000-0000-0000-00000000000a', 'x', 'claimed')$$,
  '42501', null, 'cannot post an Item with a chosen status');
select throws_ok($$update public.claims set status = 'approved' where id = 9101$$, '42501', null, 'cannot update a Claim');
select throws_ok($$delete from public.claims where id = 9101$$, '42501', null, 'cannot delete a Claim');

select lives_ok(
  $$insert into public.items (user_id, title, description, category, images, city, barangay, province, province_code, city_code, barangay_code)
    values ('00000000-0000-0000-0000-00000000000a', 'lamp', 'd', 'c', '{x.jpg}', 'c', 'b', 'p', '1', '2', '3')$$,
  'can post an Item');
select is((select status from public.items where title = 'lamp'), 'available', 'a new Item is Available');
select lives_ok(
  $$update public.items set title = 'big chair', description = 'd', category = 'c', images = '{x.jpg}',
    city = 'c', barangay = 'b', province = 'p', province_code = '1', city_code = '2', barangay_code = '3', updated_at = now() where id = 9001$$,
  'can edit the descriptive fields');
select is((select title from public.items where id = 9001), 'big chair', 'the edit is saved');

-- An Item can be edited only while it is Available. The policy hides other rows
-- from updates, so nothing fails: the edit just does not happen.
reset role;
insert into public.items (id, user_id, title, images, status, deleted_at) values
  (9002, '00000000-0000-0000-0000-00000000000a', 'reserved', '{x.jpg}', 'reserved', null),
  (9003, '00000000-0000-0000-0000-00000000000a', 'claimed', '{x.jpg}', 'claimed', null),
  (9004, '00000000-0000-0000-0000-00000000000a', 'deleted', '{x.jpg}', 'available', now());
set local role authenticated;
update public.items set title = 'changed' where id in (9002, 9003, 9004);
select is((select title from public.items where id = 9002), 'reserved', 'cannot edit a Reserved Item');
select is((select title from public.items where id = 9003), 'claimed', 'cannot edit a Claimed Item');
select is((select title from public.items where id = 9004), 'deleted', 'cannot edit a Deleted Item');

-- A Claimant
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok(
  $$insert into public.claims (item_id, user_id, status) values (9001, '00000000-0000-0000-0000-00000000000b', 'approved')$$,
  '42501', null, 'a Claimant cannot insert a Claim');
select is((select count(*)::int from public.claims), 1, 'a Claimant can still read their own Claims');
update public.items set title = 'changed' where id = 9001;
select is((select title from public.items where id = 9001), 'big chair', 'cannot edit someone else''s Item');

-- Someone else, who must not learn who claimed the Item
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from public.claims), 0, 'other users cannot see who claimed an Item');

-- A visitor
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is((select count(*)::int from public.items where id = 9001), 1, 'a visitor can still read Items');
select is((select count(*)::int from public.claims), 0, 'a visitor sees no Claims, without an error');
select throws_ok($$insert into public.items (user_id, title) values ('00000000-0000-0000-0000-00000000000a', 'x')$$,
  '42501', null, 'a visitor cannot post an Item');

select * from finish();
rollback;
