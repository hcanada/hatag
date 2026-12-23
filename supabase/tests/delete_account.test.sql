-- Tests what goes and what stays when an account is deleted, and the daily
-- clean-up of old data.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

create schema test;
grant usage on schema test to public;

-- Logs in with a password that was entered the given time ago.
create function test.login(p_user_id uuid, p_ago interval default '0') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', p_user_id, 'role', 'authenticated',
    'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now() - p_ago)::bigint))
  )::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- ann leaves. ben chats with her, cai only has Claims, dan has nothing to do with her.
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-00000000000' || c)::uuid, c || '@test.local',
  json_build_object('firstname', case c when 'a' then 'ann' when 'b' then 'ben' when 'c' then 'cai' else 'dan' end, 'lastname', 'test')::jsonb
from unnest(array['a','b','c','d']) c;
update public.profiles set bio = 'about ann' where id = '00000000-0000-0000-0000-00000000000a';

alter table public.items alter column images set default '{x.jpg}';
insert into public.items (id, user_id, title, status, deleted_at) values
  (9001, '00000000-0000-0000-0000-00000000000a', 'her chair', 'available', null),
  (9002, '00000000-0000-0000-0000-00000000000a', 'her lamp', 'reserved', null),
  (9003, '00000000-0000-0000-0000-00000000000a', 'her old fan', 'claimed', null),
  (9004, '00000000-0000-0000-0000-00000000000a', 'her deleted rug', 'available', now()),
  (9005, '00000000-0000-0000-0000-00000000000b', 'bens bike', 'reserved', null),
  (9006, '00000000-0000-0000-0000-00000000000b', 'bens books', 'available', null),
  (9007, '00000000-0000-0000-0000-00000000000b', 'bens pot', 'claimed', null);
insert into public.claims (id, item_id, user_id, status, updated_at) overriding system value values
  (9101, 9001, '00000000-0000-0000-0000-00000000000b', 'pending', null),
  (9102, 9001, '00000000-0000-0000-0000-00000000000c', 'withdrawn', null),
  (9103, 9002, '00000000-0000-0000-0000-00000000000c', 'approved', null),
  (9104, 9003, '00000000-0000-0000-0000-00000000000d', 'completed', null),
  (9105, 9005, '00000000-0000-0000-0000-00000000000a', 'approved', '2026-01-02'),
  -- Lost to ann's Claim.
  (9106, 9005, '00000000-0000-0000-0000-00000000000c', 'rejected', '2026-01-02'),
  -- Turned down before that.
  (9107, 9005, '00000000-0000-0000-0000-00000000000d', 'rejected', '2026-01-01'),
  (9108, 9006, '00000000-0000-0000-0000-00000000000a', 'pending', null),
  (9109, 9007, '00000000-0000-0000-0000-00000000000a', 'completed', null);
insert into public.notifications (user_id, type, claim_id, item_title) values
  ('00000000-0000-0000-0000-00000000000a', 'claim_received', 9101, 'her chair'),
  ('00000000-0000-0000-0000-00000000000b', 'claim_received', 9108, 'bens books');

select test.login('00000000-0000-0000-0000-00000000000a');
select public.send_message('00000000-0000-0000-0000-00000000000b', 'hi ben', 9001);
select public.report_user('00000000-0000-0000-0000-00000000000b', 'spam');
select test.login('00000000-0000-0000-0000-00000000000b');
select public.send_message('00000000-0000-0000-0000-00000000000a', 'hi ann');
select public.report_user('00000000-0000-0000-0000-00000000000a', 'scam');
reset role;
insert into public.blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d'),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d');

-- ------------------------------------------------------------
-- Who may do what
-- ------------------------------------------------------------

select ok(not has_function_privilege('anon', 'public.delete_account()', 'execute'), 'visitors cannot call delete_account');
select ok(not has_function_privilege('authenticated', 'public.clean_up()', 'execute'), 'users cannot start the clean-up');
select ok(not has_function_privilege('authenticated', 'public.handle_deleted_user()', 'execute'), 'or call the trigger function');

select test.login('00000000-0000-0000-0000-00000000000a', '6 minutes');
select throws_ok('select public.delete_account()', 'HG428', null, 'the password must have been entered just now');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_ok('select public.delete_account()', 'HG428', null, 'and a login without a password does not count');
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok('select public.delete_account()', 'HG401', null, 'deleting needs a logged-in user');
reset role;
select is((select count(*) from auth.users where email like '%@test.local'), 4::bigint, 'so far, every account is still there');

-- ------------------------------------------------------------
-- ann deletes her account
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000a');
select lives_ok('select public.delete_account()', 'she can delete it');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000b', 'still here')$$,
  'HG401', null, 'her old login cannot send Messages');
update public.profiles set bio = 'back' where id = '00000000-0000-0000-0000-00000000000a';
reset role;

select is((select count(*) from auth.users where id = '00000000-0000-0000-0000-00000000000a'), 0::bigint, 'the login is gone');
select is(
  (select concat_ws('|', first_name, last_name, coalesce(bio, 'no bio'), coalesce(created_at::text, 'no date')) from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Deleted|user|no bio|no date', 'nothing personal is left in the profile, and her old login cannot change it');
select ok((select username ~ '^deleted-[0-9a-f]{16}$' from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'not even in the username');
select is((select count(*) from public.items where user_id = '00000000-0000-0000-0000-00000000000a'), 0::bigint, 'her Items are gone, also the Deleted one');
select is((select count(*) from public.claims where user_id = '00000000-0000-0000-0000-00000000000a'), 0::bigint, 'her Claims are gone');
select is((select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-00000000000a'), 0::bigint, 'her notifications are gone');
select is((select count(*) from public.blocks), 1::bigint, 'the Blocks by her and of her are gone, and no others');

select is((select string_agg(id || ' ' || status, ', ' order by id) from public.items where id between 9001 and 9010),
  '9005 available, 9006 available, 9007 claimed', 'the Item reserved for her is Available again, and nothing else changed');
select is(
  (select string_agg(type || ' ' || item_title, ', ' order by type) from public.notifications where user_id = '00000000-0000-0000-0000-00000000000b'),
  'claimant_left bens bike, owner_left her chair', 'ben hears that the Reservation ended and that the Item he claimed is gone');
select is(
  (select string_agg(type || ' ' || item_title, ', ' order by type) from public.notifications where user_id = '00000000-0000-0000-0000-00000000000c'),
  'item_available_again bens bike, owner_left her lamp', 'cai hears that one Item is Available again and the other is gone, but not about the Claim withdrawn before');
select is((select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-00000000000d'), 0::bigint, 'dan, whose Claims had ended, hears nothing');

select is((select count(*) from public.reports), 2::bigint, 'Reports by her and about her stay');
select ok((select bool_and(messages::text like '%hi ann%' or messages::text like '%hi ben%') from public.reports), 'with their copy of the Chat');

-- ------------------------------------------------------------
-- ben still has the Chat
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000b');
select is((select first_name || ' ' || last_name || ': ' || last_message from public.my_chats()), 'Deleted user: hi ann', 'he still sees the Chat');
select is((select string_agg(body, ', ' order by id) from public.messages), 'hi ben, hi ann', 'with both sides of it');
select throws_ok($$select public.send_message('00000000-0000-0000-0000-00000000000a', 'hello?')$$, 'HG404', null, 'he cannot write to her anymore');
select lives_ok($$select public.report_user('00000000-0000-0000-0000-00000000000a', 'scam', 'she left')$$, 'but he can still report her');

-- ------------------------------------------------------------
-- An account without Chats, deleted in the dashboard
-- ------------------------------------------------------------

reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000c';
select is((select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000c'), 0::bigint, 'without a Chat, the whole profile goes');
select is((select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000d'), 1::bigint, 'and nobody else''s does');

-- ------------------------------------------------------------
-- The daily clean-up
-- ------------------------------------------------------------

select is((select schedule || ' ' || command from cron.job where jobname = 'clean-up'), '0 19 * * * select public.clean_up()', 'the clean-up runs every day');

insert into public.items (id, user_id, title, status, deleted_at) values
  (9011, '00000000-0000-0000-0000-00000000000b', 'long gone', 'available', now() - interval '31 days'),
  (9012, '00000000-0000-0000-0000-00000000000b', 'just gone', 'available', now() - interval '29 days');
insert into public.claims (id, item_id, user_id, status) overriding system value values
  (9111, 9011, '00000000-0000-0000-0000-00000000000d', 'rejected'),
  (9112, 9012, '00000000-0000-0000-0000-00000000000d', 'rejected');
update public.messages set created_at = now() - interval '7 months' where body = 'hi ben';
select public.clean_up();
select is((select string_agg(id::text, ', ' order by id) from public.items where id between 9001 and 9020), '9005, 9006, 9007, 9012', 'Items go 30 days after they were Deleted');
select is((select string_agg(id::text, ', ' order by id) from public.claims where id in (9111, 9112)), '9112', 'together with their Claims');
select is((select string_agg(body, ', ') from public.messages), 'hi ann', 'Messages go after 6 months, one by one');
select is((select count(*) from public.chats), 1::bigint, 'and the Chat stays while it has any');
select is((select count(*) from public.profiles where deleted_at is not null), 1::bigint, 'and so does what is left of her profile');

update public.messages set created_at = now() - interval '7 months';
select public.clean_up();
select is((select count(*) from public.chats), 0::bigint, 'an empty Chat goes');
select is((select count(*) from public.profiles where deleted_at is not null), 0::bigint, 'and with it the last of her profile');
select is((select count(*) from public.profiles where id in ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000d')), 2::bigint, 'but no profile of someone who is still here');
select is((select count(*) from public.reports), 3::bigint, 'Reports stay');

select * from finish();
rollback;
