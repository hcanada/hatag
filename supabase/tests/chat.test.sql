-- Tests who can message, block and report whom, the limits, and what each
-- person can read.
begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

create schema test;
grant usage on schema test to public;

create function test.login(p_user_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- a, b, c and d are people; e to n are only there to be messaged.
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-00000000000' || c)::uuid, c || '@test.local',
  json_build_object('firstname', case c when 'a' then 'ann' when 'b' then 'ben' when 'c' then 'cai' else c end, 'lastname', 'test')::jsonb
from unnest(array['a','b','c','d']) c;
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, n || '@test.local', '{"firstname":"x","lastname":"test"}'
from generate_series(1, 11) n;

alter table public.items alter column images set default '{x.jpg}';
insert into public.items (id, user_id, title, status, deleted_at) values
  (9001, '00000000-0000-0000-0000-00000000000a', 'chair', 'available', null),
  (9002, '00000000-0000-0000-0000-00000000000a', 'lamp', 'available', null),
  (9003, '00000000-0000-0000-0000-00000000000a', 'gone', 'available', now()),
  (9004, '00000000-0000-0000-0000-00000000000c', 'not theirs', 'available', null);

-- ------------------------------------------------------------
-- Sending
-- ------------------------------------------------------------

set local role authenticated;
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', 'hi')$$, 'HG401', null, 'sending needs a logged-in user');
set local role anon;
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', 'hi')$$, '42501', null, 'visitors cannot call send_message');
select throws_ok('select public.my_chats()', '42501', null, 'or my_chats');
select throws_ok('select body from public.messages', '42501', null, 'or read Messages');

select test.login('00000000-0000-0000-0000-00000000000b');
select is(
  (select body || '|' || item_title from public.send_message('00000000-0000-0000-0000-00000000000a', E'  is it free?\n ', 9001)),
  'is it free?|chair', 'a Message is trimmed and carries the Item it is about');
select is((select count(*) from public.chats), 1::bigint, 'the first Message starts the Chat');
select is(
  (select item_id from public.send_message('00000000-0000-0000-0000-00000000000a', 'hello?', 9001)),
  null, 'the same Item is not shown twice in a row');
select is(
  (select item_title from public.send_message('00000000-0000-0000-0000-00000000000a', 'and this?', 9002)),
  'lamp', 'another Item is');
select is(
  (select item_id from public.send_message('00000000-0000-0000-0000-00000000000a', 'gone?', 9003)),
  null, 'a Deleted Item is left out, but the text is sent');
select is(
  (select item_id from public.send_message('00000000-0000-0000-0000-00000000000a', 'theirs?', 9004)),
  null, 'and so is the Item of someone else');

select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', E' \n ')$$, 'HG400', null, 'an empty Message is refused');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', null)$$, 'HG400', null, 'and one without text');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', repeat('x', 1001))$$, 'HG400', null, 'and one that is too long');
select lives_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', repeat('x', 1000))$$, '1000 characters are fine');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000b', 'me')$$, 'HG403', null, 'nobody can message themselves');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-0000000000ff', 'who')$$, 'HG404', null, 'or someone who does not exist');

select test.login('00000000-0000-0000-0000-00000000000a');
select public.send_message('00000000-0000-0000-0000-00000000000b', 'yes');
select is((select count(*) from public.chats), 1::bigint, 'an answer goes into the same Chat');

-- ------------------------------------------------------------
-- Reading, and what counts as unread
-- ------------------------------------------------------------

select is((select last_message || ', mine: ' || last_message_is_mine || ', unread: ' || unread from public.my_chats()),
  'yes, mine: true, unread: false', 'whoever wrote last has nothing unread');
select test.login('00000000-0000-0000-0000-00000000000b');
select is((select first_name || ', mine: ' || last_message_is_mine || ', unread: ' || unread from public.my_chats()),
  'ann, mine: false, unread: true', 'the other person does');
select public.mark_chat_read('00000000-0000-0000-0000-00000000000a', (select min(id) from public.messages));
select is((select unread from public.my_chats()), true, 'reading an older Message is not enough');
select public.mark_chat_read('00000000-0000-0000-0000-00000000000a', 9000000000);
select is((select unread from public.my_chats()), false, 'reading the newest one is');
select test.login('00000000-0000-0000-0000-00000000000a');
select public.send_message('00000000-0000-0000-0000-00000000000b', 'still there?');
select test.login('00000000-0000-0000-0000-00000000000b');
select is((select unread from public.my_chats()), true, 'a Message that comes later is unread again');

select throws_ok('select low_read_id from public.chats', '42501', null, 'nobody can see how far the other person has read');

select test.login('00000000-0000-0000-0000-00000000000c');
select is((select count(*) from public.messages), 0::bigint, 'an outsider sees no Messages');
select is((select count(*) from public.chats), 0::bigint, 'and no Chats');
select is((select count(*) from public.my_chats()), 0::bigint, 'not in my_chats either');
select lives_ok($$select public.mark_chat_read('00000000-0000-0000-0000-00000000000a', 1)$$, 'marking a Chat that does not exist does nothing');

select test.login('00000000-0000-0000-0000-00000000000b');
select throws_ok($$insert into public.messages (chat_id, sender_id, body) select id, user_low, 'fake' from public.chats$$, '42501', null, 'Messages cannot be written directly');
select throws_ok($$update public.messages set body = 'x'$$, '42501', null, 'or changed');
select throws_ok('delete from public.messages', '42501', null, 'or deleted');
select throws_ok($$insert into public.chats (user_low, user_high, started_by) values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b')$$, '42501', null, 'Chats cannot be written directly');

-- ------------------------------------------------------------
-- Reports
-- ------------------------------------------------------------

select throws_ok($$select public.report_user('00000000-0000-0000-0000-00000000000a', 'rude')$$, 'HG400', null, 'a Report needs a known reason');
select throws_ok($$select public.report_user('00000000-0000-0000-0000-00000000000a', 'other', repeat('x', 501))$$, 'HG400', null, 'and short details');
select throws_ok($$select public.report_user('00000000-0000-0000-0000-00000000000c', 'spam')$$, 'HG404', null, 'and a Chat with that person');
select lives_ok($$select public.report_user('00000000-0000-0000-0000-00000000000a', 'scam', ' asked for money ')$$, 'a user can report the other person');
select throws_ok('select 1 from public.reports', '42501', null, 'users cannot read Reports');
reset role;
select is(
  (select reason || '|' || details || '|' || (messages->0->>'body') || '|' || (messages->-1->>'body') || '|' || (messages->-1->>'from') || '|' || jsonb_array_length(messages) from public.reports),
  'scam|asked for money|is it free?|still there?|reported|8', 'a Report keeps the Messages, oldest first');

-- ------------------------------------------------------------
-- Blocks
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000a');
select lives_ok($$insert into public.blocks (blocked_id) values ('00000000-0000-0000-0000-00000000000b')$$, 'a user can block someone');
select throws_ok($$insert into public.blocks (blocked_id) values ('00000000-0000-0000-0000-00000000000a')$$, '23514', null, 'but not themselves');
select throws_ok($$insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b')$$, '42501', null, 'or in the name of someone else');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000b', 'x')$$, 'HG423', null, 'whoever blocks cannot send');
select test.login('00000000-0000-0000-0000-00000000000b');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', 'x')$$, 'HG423', null, 'and neither can the blocked person');
select throws_ok('select public.send_claim(9001)', 'HG423', null, 'who cannot claim the Items of whoever blocked them');
select is((select count(*) from public.blocks), 0::bigint, 'and cannot look up that they were blocked');
delete from public.blocks;
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', 'x')$$, 'HG423', null, 'or lift the Block');
select is((select count(*) from public.messages where body = 'yes'), 1::bigint, 'the old Messages can still be read');
select test.login('00000000-0000-0000-0000-00000000000a');
delete from public.blocks;
select test.login('00000000-0000-0000-0000-00000000000b');
select lives_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', 'thanks')$$, 'unblocking lets both write again');

-- ------------------------------------------------------------
-- Limits
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000c');
select lives_ok($$select public.send_message(('00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'hi') from generate_series(1, 10) n$$, '10 new Chats in a day are fine');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-000000000111', 'hi')$$, 'HG430', null, 'the 11th is refused');
select lives_ok($$select public.send_message('00000000-0000-0000-0000-000000000101', 'again') from generate_series(1, 10)$$, 'existing Chats go on, up to 20 Messages a minute');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-000000000101', 'again')$$, 'HG429', null, 'the 21st is refused');
reset role;
update public.messages set created_at = now() - interval '2 minutes';
select test.login('00000000-0000-0000-0000-00000000000c');
select lives_ok($$select public.send_message('00000000-0000-0000-0000-000000000101', 'later')$$, 'a little later it works again');

select test.login('00000000-0000-0000-0000-00000000000d');
select lives_ok($$
  do $do$ begin
    for i in 1..3 loop perform public.withdraw_claim(public.send_claim(9001)); end loop;
  end $do$
$$, '3 Claims on the same Item in a day are fine');
select throws_ok('select public.send_claim(9001)', 'HG429', null, 'the 4th is refused');
select is((select count(*) from public.claims where item_id = 9001), 3::bigint, 'and not saved');
select lives_ok('select public.send_claim(9002)', 'another Item can still be claimed');

select * from finish();
rollback;
