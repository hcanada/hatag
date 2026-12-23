-- Tests who can report an Item, what a Report keeps, and take_down_item.
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

create schema test;
grant usage on schema test to public;

create function test.login(p_user_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-00000000000' || c)::uuid, c || '@test.local',
  json_build_object('firstname', case c when 'a' then 'owner' when 'b' then 'ana' else 'ben' end, 'lastname', 'test')::jsonb
from unnest(array['a','b','c']) c;

alter table public.items alter column images set default '{x.jpg}';
insert into public.items (id, user_id, title, description, status, claimed_by, deleted_at) values
  (9001, '00000000-0000-0000-0000-00000000000a', 'fake phone', 'send money first', 'available', null, null),
  (9002, '00000000-0000-0000-0000-00000000000a', 'reserved', 'd', 'reserved', '00000000-0000-0000-0000-00000000000b', null),
  (9003, '00000000-0000-0000-0000-00000000000a', 'gone', 'd', 'available', null, now()),
  (9004, '00000000-0000-0000-0000-00000000000a', 'four', 'd', 'available', null, null),
  (9005, '00000000-0000-0000-0000-00000000000a', 'five', 'd', 'available', null, null),
  (9006, '00000000-0000-0000-0000-00000000000a', 'six', 'd', 'available', null, null),
  (9007, '00000000-0000-0000-0000-00000000000a', 'seven', 'd', 'claimed', '00000000-0000-0000-0000-00000000000c', null);
insert into public.claims (id, item_id, user_id, status) overriding system value values
  (9101, 9001, '00000000-0000-0000-0000-00000000000b', 'pending'),
  (9102, 9001, '00000000-0000-0000-0000-00000000000c', 'rejected'),
  (9201, 9002, '00000000-0000-0000-0000-00000000000b', 'approved'),
  (9701, 9007, '00000000-0000-0000-0000-00000000000c', 'completed');

-- ------------------------------------------------------------
-- Reporting
-- ------------------------------------------------------------

set local role authenticated;
select throws_ok($$select public.report_item(9001, 'scam')$$, 'HG401', null, 'reporting needs a logged-in user');
set local role anon;
select throws_ok($$select public.report_item(9001, 'scam')$$, '42501', null, 'visitors cannot call report_item');

select test.login('00000000-0000-0000-0000-00000000000a');
select throws_ok($$select public.report_item(9001, 'scam')$$, 'HG403', null, 'an Owner cannot report their own Item');

select test.login('00000000-0000-0000-0000-00000000000b');
select throws_ok($$select public.report_item(9003, 'scam')$$, 'HG404', null, 'nobody can report a Deleted Item');
select throws_ok($$select public.report_item(999999, 'scam')$$, 'HG404', null, 'or one that does not exist');
select throws_ok($$select public.report_item(9001, 'harassment')$$, 'HG400', null, 'a reason for people does not fit an Item');
select throws_ok($$select public.report_item(9001, null)$$, 'HG400', null, 'a reason is required');
select throws_ok($$select public.report_item(9001, 'other', repeat('x', 501))$$, 'HG400', null, 'the details have a limit');
select lives_ok($$select public.report_item(9001, 'scam', ' asks for money ')$$, 'anyone else can report an Item');
select throws_ok($$select public.report_item(9001, 'other')$$, 'HG410', null, 'but only once');
select throws_ok('select 1 from public.reports', '42501', null, 'and cannot read Reports');
select is((select status from public.items where id = 9001), 'available', 'a reported Item stays visible');

select test.login('00000000-0000-0000-0000-00000000000a');
update public.items set title = 'nice phone', description = 'edited' where id = 9001;
reset role;
select is(
  (select reason || '|' || details || '|' || (item->>'title') || '|' || (item->>'description') || '|' || (item->'images'->>0) from public.reports where item_id = 9001),
  'scam|asks for money|fake phone|send money first|x.jpg', 'a Report keeps the Item as it was');
select is(
  (select first_name from public.reports join public.profiles on profiles.id = reported_id where item_id = 9001),
  'owner', 'and knows its Owner');

select test.login('00000000-0000-0000-0000-00000000000b');
select lives_ok($$select public.report_item(id, 'other') from public.items where id in (9004, 9005, 9006, 9007)$$, '5 Reports a day are fine, also on a Claimed Item');
select throws_ok($$select public.report_item(9002, 'other')$$, 'HG429', null, 'the 6th is refused');
select public.send_message('00000000-0000-0000-0000-00000000000a', 'hi');
select throws_ok($$select public.report_user('00000000-0000-0000-0000-00000000000a', 'spam')$$, 'HG429', null, 'the limit counts Reports about people too');

select test.login('00000000-0000-0000-0000-00000000000c');
select lives_ok($$select public.report_item(9001, 'banned')$$, 'someone else can report the same Item');
select public.send_message('00000000-0000-0000-0000-00000000000a', 'hi');
select lives_ok($$select public.report_user('00000000-0000-0000-0000-00000000000a', 'harassment')$$, 'reporting a person still works');

reset role;
select throws_ok($$insert into public.reports (reason, messages, item) values ('other', '[]', '{}')$$, '23514', null, 'a Report has one subject');
select throws_ok($$insert into public.reports (reason) values ('other')$$, '23514', null, 'and never none');

-- ------------------------------------------------------------
-- Taking an Item down
-- ------------------------------------------------------------

select ok(not has_function_privilege('anon', f, 'execute') and not has_function_privilege('authenticated', f, 'execute'),
  'no user of the app can call ' || f)
from unnest(array['public.take_down_item(bigint)', 'public.remove_item(public.items, text)']) f;

select is(public.take_down_item(9001),
  'Took down Item 9001 ("nice phone") and ended 1 open Claim(s). Its photos are still in Storage.',
  'take_down_item says what it did');
select isnt((select deleted_at from public.items where id = 9001), null, 'the Item is gone');
select is((select string_agg(status, ', ' order by id) from public.claims where item_id = 9001), 'rejected, rejected', 'its Pending Claim is Rejected');
select is(
  (select string_agg(first_name || ': ' || type, ', ' order by first_name) from public.notifications
   join public.profiles on profiles.id = notifications.user_id where item_title = 'nice phone'),
  'ana: item_taken_down, owner: own_item_taken_down', 'the Owner and the open Claimant are told');
select throws_ok('select public.take_down_item(9001)', 'P0001', 'Item 9001 ("nice phone") is already deleted', 'it cannot be taken down twice');
select throws_ok('select public.take_down_item(999999)', 'P0001', 'There is no Item 999999', 'an unknown Item is named');

select public.take_down_item(9002);
select is((select status from public.claims where id = 9201), 'cancelled', 'an Approved Claim is Cancelled');
select public.take_down_item(9007);
select is((select status from public.claims where id = 9701), 'completed', 'a Completed Claim stays Completed');
select is((select count(*) from public.notifications where item_title = 'seven'), 1::bigint, 'and only the Owner is told');

select test.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*) from public.notifications where type = 'own_item_taken_down'), 3::bigint, 'the Owner can read their notifications');
select public.delete_item(9004);
reset role;
select is((select count(*) from public.notifications where type = 'own_item_taken_down'), 3::bigint, 'an Owner who deletes an Item is not told it was taken down');
select throws_ok($$insert into public.notifications (user_id, type, item_title) values ('00000000-0000-0000-0000-00000000000a', 'claim_approved', 'x')$$,
  '23514', null, 'every other notification still needs a Claim');

select * from finish();
rollback;
