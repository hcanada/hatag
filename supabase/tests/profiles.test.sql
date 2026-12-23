-- Tests which parts of a profile a user can change.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ann@test.local', '{"firstname":"ann marie","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@test.local', '{"firstname":"ben","lastname":"test"}');
select is((select count(*) from public.profiles where last_name = 'test'), 2::bigint, 'sign-up still creates the profile');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

update public.profiles set first_name = 'Ana', last_name = 'Peña', bio = 'Hi' where id = '00000000-0000-0000-0000-00000000000a';
select is(
  (select first_name || ' ' || last_name || ': ' || bio from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Ana Peña: Hi', 'a user can change their name and bio');
update public.profiles set bio = 'hacked' where id = '00000000-0000-0000-0000-00000000000b';
select is((select bio from public.profiles where id = '00000000-0000-0000-0000-00000000000b'), null, 'but not those of someone else');

select throws_ok('update public.profiles set verified = true', '42501', null, 'cannot write verified');
select throws_ok($$update public.profiles set username = 'admin'$$, '42501', null, 'cannot write username');
select throws_ok($$update public.profiles set created_at = '2000-01-01'$$, '42501', null, 'cannot write created_at');
select throws_ok($$insert into public.profiles (id, first_name, last_name) values ('00000000-0000-0000-0000-00000000000a', 'x', 'y')$$, '42501', null, 'cannot add a profile');
select throws_ok('delete from public.profiles', '42501', null, 'cannot delete a profile');

select throws_ok($$update public.profiles set bio = repeat('x', 301) where id = '00000000-0000-0000-0000-00000000000a'$$, '23514', null, 'the bio has a limit');
select throws_ok($$update public.profiles set first_name = '' where id = '00000000-0000-0000-0000-00000000000a'$$, '23514', null, 'the name cannot be empty');
select throws_ok($$update public.profiles set last_name = repeat('x', 101) where id = '00000000-0000-0000-0000-00000000000a'$$, '23514', null, 'or very long');

reset role;
set local role anon;
select is((select count(*) from public.profiles where last_name = 'Peña'), 1::bigint, 'visitors can still read profiles');
select throws_ok($$update public.profiles set bio = 'x'$$, '42501', null, 'but not change them');

select * from finish();
rollback;
