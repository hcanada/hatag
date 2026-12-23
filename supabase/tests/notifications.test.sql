-- Tests which notifications each status change creates, who may read them, and
-- what my_claims() shows.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

create schema test;
grant usage on schema test to public;

create function test.login(p_user_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- Every notification about an Item, as "who: type", in alphabetical order.
create function test.sent(p_item_id bigint) returns text language sql security definer as $$
  select coalesce(string_agg(profiles.first_name || ': ' || n.type, ', ' order by profiles.first_name, n.type), 'none')
  from public.notifications n
  join public.claims on claims.id = n.claim_id
  join public.profiles on profiles.id = n.user_id
  where claims.item_id = p_item_id;
$$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'owner@test.local', '{"firstname":"owner","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ana@test.local', '{"firstname":"ana","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000c', 'ben@test.local', '{"firstname":"ben","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000d', 'cai@test.local', '{"firstname":"cai","lastname":"test"}');

alter table public.items alter column images set default '{x.jpg}';
insert into public.items (id, user_id, title, city, barangay, status, claimed_by) values
  (9001, '00000000-0000-0000-0000-00000000000a', 'new claim',   'Cebu', 'Lahug', 'available', null),
  (9002, '00000000-0000-0000-0000-00000000000a', 'two pending', 'Cebu', 'Lahug', 'available', null),
  (9003, '00000000-0000-0000-0000-00000000000a', 'to reject',   'Cebu', 'Lahug', 'available', null),
  (9004, '00000000-0000-0000-0000-00000000000a', 'to cancel',   'Cebu', 'Lahug', 'reserved', '00000000-0000-0000-0000-00000000000b'),
  (9005, '00000000-0000-0000-0000-00000000000a', 'to hand over','Cebu', 'Lahug', 'reserved', '00000000-0000-0000-0000-00000000000b'),
  (9006, '00000000-0000-0000-0000-00000000000a', 'to delete',   'Cebu', 'Lahug', 'available', null),
  (9007, '00000000-0000-0000-0000-00000000000a', 'reserved to delete', 'Cebu', 'Lahug', 'reserved', '00000000-0000-0000-0000-00000000000b'),
  (9008, '00000000-0000-0000-0000-00000000000a', 'pending to withdraw', 'Cebu', 'Lahug', 'available', null),
  (9009, '00000000-0000-0000-0000-00000000000a', 'reserved to withdraw', 'Cebu', 'Lahug', 'reserved', '00000000-0000-0000-0000-00000000000b');

-- On 9004 and 9009, ben lost to ana's Claim. The Owner had turned cai down before that.
-- now() never moves inside a test, so the times are written out.
insert into public.claims (id, item_id, user_id, status, updated_at) overriding system value values
  (9121, 9002, '00000000-0000-0000-0000-00000000000b', 'pending',  null),
  (9122, 9002, '00000000-0000-0000-0000-00000000000c', 'pending',  null),
  (9123, 9002, '00000000-0000-0000-0000-00000000000d', 'rejected', '2026-01-01 10:00+08'),
  (9131, 9003, '00000000-0000-0000-0000-00000000000b', 'pending',  null),
  (9141, 9004, '00000000-0000-0000-0000-00000000000b', 'approved', '2026-01-02 10:00+08'),
  (9142, 9004, '00000000-0000-0000-0000-00000000000c', 'rejected', '2026-01-02 10:00+08'),
  (9143, 9004, '00000000-0000-0000-0000-00000000000d', 'rejected', '2026-01-01 10:00+08'),
  (9151, 9005, '00000000-0000-0000-0000-00000000000b', 'approved', '2026-01-02 10:00+08'),
  (9161, 9006, '00000000-0000-0000-0000-00000000000b', 'pending',  null),
  (9162, 9006, '00000000-0000-0000-0000-00000000000c', 'rejected', '2026-01-01 10:00+08'),
  (9171, 9007, '00000000-0000-0000-0000-00000000000b', 'approved', '2026-01-02 10:00+08'),
  (9181, 9008, '00000000-0000-0000-0000-00000000000b', 'pending',  null),
  (9191, 9009, '00000000-0000-0000-0000-00000000000b', 'approved', '2026-01-02 10:00+08'),
  (9192, 9009, '00000000-0000-0000-0000-00000000000c', 'rejected', '2026-01-02 10:00+08'),
  (9193, 9009, '00000000-0000-0000-0000-00000000000d', 'rejected', '2026-01-01 10:00+08');

-- ------------------------------------------------------------
-- What each status change sends
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000b');
select public.send_claim(9001);
select is(test.sent(9001), 'owner: claim_received', 'a new Claim tells the Owner');
select throws_ok('select public.send_claim(9001)', 'HG410', null, 'a second Claim is refused');
select is(test.sent(9001), 'owner: claim_received', 'and a refused Claim tells nobody');

select test.login('00000000-0000-0000-0000-00000000000a');
select public.approve_claim(9121);
select is(test.sent(9002), 'ana: claim_approved, ben: claim_rejected',
  'approving tells the chosen Claimant and the others who were Pending');
select public.reject_claim(9131);
select is(test.sent(9003), 'ana: claim_rejected', 'rejecting tells the Claimant');
select public.cancel_reservation(9141);
select is(test.sent(9004), 'ana: reservation_cancelled, ben: item_available_again',
  'cancelling tells the Claimant and whoever lost to them, not who was turned down directly');
select public.mark_item_claimed(9151);
select is(test.sent(9005), 'none', 'a hand-over tells nobody');
select public.delete_item(9006);
select is(test.sent(9006), 'ana: item_deleted', 'deleting tells only Claimants with an open Claim');
select public.delete_item(9007);
select is(test.sent(9007), 'ana: item_deleted', 'deleting a Reserved Item tells its Claimant');

select test.login('00000000-0000-0000-0000-00000000000b');
select public.withdraw_claim(9181);
select is(test.sent(9008), 'none', 'withdrawing a Pending Claim tells nobody');
select public.withdraw_claim(9191);
select is(test.sent(9009), 'ben: item_available_again, owner: reservation_withdrawn',
  'withdrawing an Approved Claim tells the Owner and whoever lost to it');

-- The whole path, without written-out times.
select test.login('00000000-0000-0000-0000-00000000000a');
select public.cancel_reservation(9121);
select is(test.sent(9002),
  'ana: claim_approved, ana: reservation_cancelled, ben: claim_rejected, ben: item_available_again',
  'approve_claim leaves what cancel_reservation needs to find who lost');

-- ------------------------------------------------------------
-- Who may read and change them
-- ------------------------------------------------------------

select is(
  (select string_agg(type || ' on ' || item_title, ', ' order by type) from public.notifications),
  'claim_received on new claim, reservation_withdrawn on reserved to withdraw',
  'a user sees only their own notifications, with the title of the Item');

select test.login('00000000-0000-0000-0000-00000000000c');
update public.notifications set read_at = now();
reset role;
select is(
  (select string_agg(distinct first_name, ', ') from public.notifications
   join public.profiles on profiles.id = notifications.user_id where read_at is not null),
  'ben', 'a user can mark only their own notifications as read');

select test.login('00000000-0000-0000-0000-00000000000c');
select throws_ok($$update public.notifications set item_title = 'x'$$, '42501', null, 'users cannot change the text');
select throws_ok('delete from public.notifications', '42501', null, 'users cannot delete notifications');
select throws_ok(
  $$insert into public.notifications (user_id, type, claim_id, item_title)
    values ('00000000-0000-0000-0000-00000000000b', 'claim_approved', 9121, 'fake')$$,
  '42501', null, 'users cannot send notifications');

set local role anon;
select throws_ok('select 1 from public.notifications', '42501', null, 'logged-out visitors cannot read them');
select throws_ok('select public.my_claims()', '42501', null, 'or call my_claims');
reset role;

-- ------------------------------------------------------------
-- my_claims
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000c');
select is(
  (select string_agg(id::text, ', ' order by id) from public.my_claims()),
  '9122, 9142, 9162, 9192', 'my_claims lists the Claims the user sent, and no others');
select is(
  (select item_title || ', ' || item_image || ', ' || item_barangay || ', ' || item_city from public.my_claims() where id = 9142),
  'to cancel, x.jpg, Lahug, Cebu', 'with the details of the Item');
select is((select item_deleted from public.my_claims() where id = 9142), false, 'which is not Deleted');
select is((select item_deleted from public.my_claims() where id = 9162), true, 'a Deleted Item is marked');
select is((select item_title from public.my_claims() where id = 9162), 'to delete', 'and keeps its title');
select ok(
  (select item_image is null and item_city is null and item_barangay is null from public.my_claims() where id = 9162),
  'but shows nothing else');

select test.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*) from public.my_claims()), 0::bigint, 'an Owner does not see Claims on their Items here');

select * from finish();
rollback;
