-- Tests every Item and Claim status change (ADR 0001).
begin;
create extension if not exists pgtap with schema extensions;
select plan(60);

-- ------------------------------------------------------------
-- Helpers and fixtures
-- ------------------------------------------------------------

create schema test;
grant usage on schema test to public;

-- Act as a logged-in user, the way PostgREST does.
create function test.login(p_user_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

create function test.item(p_id bigint) returns text language sql security definer as $$
  select status || case when claimed_by is null then '' else ' for ' || (select first_name from public.profiles where id = claimed_by) end
    || case when deleted_at is null then '' else ' (deleted)' end
  from public.items where id = p_id;
$$;

create function test.claim(p_id bigint) returns text language sql security definer as $$
  select status from public.claims where id = p_id;
$$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'owner@test.local', '{"firstname":"owner","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ana@test.local', '{"firstname":"ana","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000c', 'ben@test.local', '{"firstname":"ben","lastname":"test"}');

-- Items 9001-9009, all owned by "owner". Every Item needs an image.
alter table public.items alter column images set default '{x.jpg}';
insert into public.items (id, user_id, title, status, claimed_by, deleted_at) values
  (9001, '00000000-0000-0000-0000-00000000000a', 'available',         'available', null, null),
  (9002, '00000000-0000-0000-0000-00000000000a', 'reserved for ana',  'reserved', '00000000-0000-0000-0000-00000000000b', null),
  (9003, '00000000-0000-0000-0000-00000000000a', 'claimed by ana',    'claimed',  '00000000-0000-0000-0000-00000000000b', null),
  (9004, '00000000-0000-0000-0000-00000000000a', 'deleted',           'available', null, now()),
  (9005, '00000000-0000-0000-0000-00000000000a', 'two pending',       'available', null, null),
  (9006, '00000000-0000-0000-0000-00000000000a', 'reserved to cancel','reserved', '00000000-0000-0000-0000-00000000000b', null),
  (9007, '00000000-0000-0000-0000-00000000000a', 'reserved to delete','reserved', '00000000-0000-0000-0000-00000000000b', null),
  (9008, '00000000-0000-0000-0000-00000000000a', 'pending to delete', 'available', null, null),
  (9009, '00000000-0000-0000-0000-00000000000a', 'claimed to delete', 'claimed',  '00000000-0000-0000-0000-00000000000b', null);

insert into public.claims (id, item_id, user_id, status) overriding system value values
  (9102, 9002, '00000000-0000-0000-0000-00000000000b', 'approved'),
  (9103, 9003, '00000000-0000-0000-0000-00000000000b', 'completed'),
  (9104, 9004, '00000000-0000-0000-0000-00000000000b', 'pending'),
  (9151, 9005, '00000000-0000-0000-0000-00000000000b', 'pending'),
  (9152, 9005, '00000000-0000-0000-0000-00000000000c', 'pending'),
  (9106, 9006, '00000000-0000-0000-0000-00000000000b', 'approved'),
  (9107, 9006, '00000000-0000-0000-0000-00000000000c', 'rejected'),
  (9108, 9007, '00000000-0000-0000-0000-00000000000b', 'approved'),
  (9109, 9008, '00000000-0000-0000-0000-00000000000b', 'pending'),
  (9110, 9008, '00000000-0000-0000-0000-00000000000c', 'rejected'),
  (9111, 9009, '00000000-0000-0000-0000-00000000000b', 'completed');

-- ------------------------------------------------------------
-- Who may call the functions
-- ------------------------------------------------------------

select ok(not has_function_privilege('anon', f, 'execute'), 'anon cannot call ' || f)
from unnest(array[
  'public.send_claim(bigint)', 'public.approve_claim(bigint)', 'public.reject_claim(bigint)',
  'public.mark_item_claimed(bigint)', 'public.cancel_reservation(bigint)', 'public.delete_item(bigint)',
  'public.withdraw_claim(bigint)'
]) f;
select ok(
  not has_function_privilege('authenticated', 'public.lock_claim_for_owner(bigint, text)', 'execute'),
  'users cannot call the internal helper');
select ok(
  not has_function_privilege('authenticated', 'public.end_reservation(public.claims, text)', 'execute'),
  'nor the one that ends a Reservation');

set local role authenticated;
select throws_ok('select public.send_claim(9001)', 'HG401', null, 'send_claim needs a logged-in user');
select throws_ok('select public.approve_claim(9151)', 'HG401', null, 'Claim actions need a logged-in user');
select throws_ok('select public.delete_item(9001)', 'HG401', null, 'delete_item needs a logged-in user');
select throws_ok('select public.withdraw_claim(9151)', 'HG401', null, 'withdraw_claim needs a logged-in user');
reset role;

-- ------------------------------------------------------------
-- send_claim
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000b');
select lives_ok('select public.send_claim(9001)', 'a user can claim an Available Item');
select throws_ok('select public.send_claim(9001)', 'HG410', null, 'but only once while the Claim is Pending');
select throws_ok('select public.send_claim(9002)', 'HG409', null, 'a Reserved Item takes no Claims');
select throws_ok('select public.send_claim(9003)', 'HG409', null, 'a Claimed Item takes no Claims');
select throws_ok('select public.send_claim(9004)', 'HG404', null, 'a Deleted Item takes no Claims');
select throws_ok('select public.send_claim(999999)', 'HG404', null, 'an unknown Item takes no Claims');
select is(
  (select status from public.claims where item_id = 9001), 'pending', 'a new Claim is Pending');

select test.login('00000000-0000-0000-0000-00000000000a');
select throws_ok('select public.send_claim(9001)', 'HG403', null, 'an Owner cannot claim their own Item');

-- ------------------------------------------------------------
-- Only the Owner may act on a Claim
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000b');
select throws_ok('select public.approve_claim(9151)', 'HG403', null, 'a Claimant cannot approve their own Claim');
select throws_ok('select public.reject_claim(9152)', 'HG403', null, 'a Claimant cannot reject a rival Claim');
select throws_ok('select public.mark_item_claimed(9102)', 'HG403', null, 'a Claimant cannot mark the Item Claimed');
select throws_ok('select public.cancel_reservation(9102)', 'HG403', null, 'a Claimant cannot cancel the Reservation');
select throws_ok('select public.delete_item(9001)', 'HG403', null, 'a Claimant cannot delete the Item');

-- ------------------------------------------------------------
-- approve_claim and reject_claim
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000a');
select throws_ok('select public.approve_claim(9104)', 'HG404', null, 'no approving on a Deleted Item');
select throws_ok('select public.approve_claim(999999)', 'HG404', null, 'no approving an unknown Claim');
select lives_ok('select public.approve_claim(9151)', 'the Owner can approve a Pending Claim');
select is(test.item(9005), 'reserved for ana', 'approving reserves the Item for the Claimant');
select is(test.claim(9151), 'approved', 'the chosen Claim is Approved');
select is(test.claim(9152), 'rejected', 'every other Pending Claim is Rejected');
select throws_ok('select public.approve_claim(9152)', 'HG409', null, 'a Rejected Claim cannot be approved');
select throws_ok('select public.reject_claim(9151)', 'HG409', null, 'an Approved Claim cannot be rejected');

select lives_ok(
  'select public.reject_claim((select id from public.claims where item_id = 9001))',
  'the Owner can reject a Pending Claim');
select is(test.item(9001), 'available', 'rejecting leaves the Item Available');

select test.login('00000000-0000-0000-0000-00000000000b');
select lives_ok('select public.send_claim(9001)', 'a Rejected Claimant may claim again');

-- ------------------------------------------------------------
-- mark_item_claimed and cancel_reservation
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000a');
select public.mark_item_claimed(9102);
select is(test.item(9002) || ', ' || test.claim(9102), 'claimed for ana, completed',
  'a hand-over makes the Item Claimed and the Claim Completed');
select throws_ok('select public.cancel_reservation(9102)', 'HG409', null, 'Claimed is final');

select public.cancel_reservation(9106);
select is(test.item(9006) || ', ' || test.claim(9106), 'available, cancelled',
  'cancelling makes the Item Available and the Claim Cancelled');
select is(test.claim(9107), 'rejected', 'Rejected Claims stay Rejected after a cancelled Reservation');
select throws_ok('select public.mark_item_claimed(9106)', 'HG409', null, 'a Cancelled Claim cannot be handed over');

select test.login('00000000-0000-0000-0000-00000000000b');
select lives_ok('select public.send_claim(9006)', 'a Claimant whose Reservation was Cancelled may claim again');

-- ------------------------------------------------------------
-- delete_item
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000a');
select public.delete_item(9007);
select is(test.claim(9108), 'cancelled', 'deleting a Reserved Item cancels its Approved Claim');
select public.delete_item(9008);
select is(test.claim(9109) || ', ' || test.claim(9110), 'rejected, rejected', 'deleting an Item rejects its Pending Claims');
select public.delete_item(9009);
select is(test.item(9009) || ', ' || test.claim(9111), 'claimed for ana (deleted), completed',
  'deleting a Claimed Item leaves its Completed Claim alone');
select throws_ok('select public.delete_item(9007)', 'HG404', null, 'an Item cannot be deleted twice');

-- ------------------------------------------------------------
-- withdraw_claim
-- ------------------------------------------------------------

reset role;
insert into public.items (id, user_id, title, status, claimed_by) values
  (9010, '00000000-0000-0000-0000-00000000000a', 'pending to withdraw',  'available', null),
  (9011, '00000000-0000-0000-0000-00000000000a', 'reserved to withdraw', 'reserved', '00000000-0000-0000-0000-00000000000b');
insert into public.claims (id, item_id, user_id, status) overriding system value values
  (9201, 9010, '00000000-0000-0000-0000-00000000000b', 'pending'),
  (9202, 9010, '00000000-0000-0000-0000-00000000000c', 'pending'),
  (9211, 9011, '00000000-0000-0000-0000-00000000000b', 'approved'),
  (9212, 9011, '00000000-0000-0000-0000-00000000000c', 'rejected');

select test.login('00000000-0000-0000-0000-00000000000a');
select throws_ok('select public.withdraw_claim(9201)', 'HG403', null, 'an Owner cannot withdraw a Claim on their Item');
select test.login('00000000-0000-0000-0000-00000000000c');
select throws_ok('select public.withdraw_claim(9211)', 'HG403', null, 'nor can another Claimant');

select test.login('00000000-0000-0000-0000-00000000000b');
select throws_ok('select public.withdraw_claim(999999)', 'HG404', null, 'no withdrawing an unknown Claim');
select throws_ok('select public.withdraw_claim(9104)', 'HG404', null, 'no withdrawing on a Deleted Item');
select throws_ok('select public.withdraw_claim(9103)', 'HG409', null, 'a Completed Claim cannot be withdrawn');

select public.withdraw_claim(9201);
select is(test.item(9010) || ', ' || test.claim(9201) || ', ' || test.claim(9202), 'available, withdrawn, pending',
  'withdrawing a Pending Claim changes only that Claim');
select throws_ok('select public.withdraw_claim(9201)', 'HG409', null, 'a Claim cannot be withdrawn twice');
select lives_ok('select public.send_claim(9010)', 'a Claimant who withdrew may claim again');

select public.withdraw_claim(9211);
select is(test.item(9011) || ', ' || test.claim(9211) || ', ' || test.claim(9212), 'available, withdrawn, rejected',
  'withdrawing an Approved Claim makes the Item Available, and Rejected Claims stay Rejected');

select test.login('00000000-0000-0000-0000-00000000000a');
select throws_ok('select public.approve_claim(9201)', 'HG409', null, 'a Withdrawn Claim cannot be approved');
select throws_ok('select public.mark_item_claimed(9211)', 'HG409', null, 'or handed over');
select throws_ok('select public.cancel_reservation(9211)', 'HG409', null, 'or cancelled');
select lives_ok('select public.approve_claim(9202)', 'the Owner can approve someone else after a withdrawal');

select * from finish();
rollback;
