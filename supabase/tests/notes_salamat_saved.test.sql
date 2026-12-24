-- Tests Notes on Claims, Salamat, Saved items and the search: who may do what,
-- and what nobody else can find out.
begin;
create extension if not exists pgtap with schema extensions;
select plan(65);

create schema test;
grant usage on schema test to public;

create function test.login(p_user_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function test.claim(p_id bigint) returns public.claims language sql security definer as $$
  select * from public.claims where id = p_id;
$$;
-- Notifications of one type, as "who", in alphabetical order.
create function test.told(p_type text) returns text language sql security definer as $$
  select coalesce(string_agg(first_name, ', ' order by first_name), 'nobody')
  from public.notifications join public.profiles on profiles.id = user_id where type = p_type;
$$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'owner@test.local', '{"firstname":"owner","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ana@test.local', '{"firstname":"ana","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000c', 'ben@test.local', '{"firstname":"ben","lastname":"test"}'),
  ('00000000-0000-0000-0000-00000000000d', 'cai@test.local', '{"firstname":"cai","lastname":"test"}');

alter table public.items alter column images set default '{x.jpg}';
insert into public.items (id, user_id, title, description, category, province_code, status, deleted_at) values
  (9001, '00000000-0000-0000-0000-00000000000a', 'zz Wooden Chair', 'Sturdy, 100% wood', 'furniture', '1', 'available', null),
  (9002, '00000000-0000-0000-0000-00000000000a', 'zz Baby bed', 'A crib with a mattress', 'baby', '2', 'available', null),
  (9003, '00000000-0000-0000-0000-00000000000a', 'zz Mattress for a crib', null, 'baby', '1', 'available', null),
  (9004, '00000000-0000-0000-0000-00000000000a', 'zz Reserved crib', 'x', 'baby', '1', 'reserved', null),
  (9005, '00000000-0000-0000-0000-00000000000a', 'zz Deleted crib', 'x', 'baby', '1', 'available', now()),
  (9006, '00000000-0000-0000-0000-00000000000a', 'zz lamp', 'x', 'other', '1', 'reserved', null),
  (9007, '00000000-0000-0000-0000-00000000000a', 'zz fan', 'x', 'other', '1', 'claimed', null),
  (9008, '00000000-0000-0000-0000-00000000000a', 'zz pot', 'x', 'other', '1', 'claimed', null),
  (9009, '00000000-0000-0000-0000-00000000000a', 'zz gone', 'x', 'other', '1', 'claimed', now()),
  (9010, '00000000-0000-0000-0000-00000000000c', 'zz bens', 'x', 'other', '1', 'claimed', null);
insert into public.claims (id, item_id, user_id, status, note, updated_at) overriding system value values
  (9106, 9006, '00000000-0000-0000-0000-00000000000b', 'approved', 'what the owner read', null),
  (9107, 9007, '00000000-0000-0000-0000-00000000000b', 'completed', null, null),
  (9108, 9008, '00000000-0000-0000-0000-00000000000c', 'completed', null, null),
  (9109, 9009, '00000000-0000-0000-0000-00000000000b', 'completed', null, null);

-- ------------------------------------------------------------
-- Notes
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000b');
create temp table sent as select public.send_claim(9001, E'  Saturday works \n') as id;
select is((test.claim((select id from sent))).note, 'Saturday works', 'a Claim keeps its Note, without the spaces around it');
select is((test.claim((select id from sent))).note_edited_at, null, 'a new Note is not edited');
select is((test.claim(public.send_claim(9002, E' \n '))).note, null, 'an empty Note is none');
select is((test.claim(public.send_claim(9003))).note, null, 'and a Claim does not need one');
select throws_ok($$select public.send_claim(9001, repeat('x', 301))$$, 'HG400', null, 'a Note has a limit');

select lives_ok($$select public.edit_claim_note((select id from sent), 'Saturday works')$$, 'saving the same Note is fine');
select is((test.claim((select id from sent))).note_edited_at, null, 'and does not make it edited');
select public.edit_claim_note((select id from sent), 'Sunday');
select is((test.claim((select id from sent))).note, 'Sunday', 'a Claimant can change the Note of a Pending Claim');
select isnt((test.claim((select id from sent))).note_edited_at, null, 'which says that it was edited');
select is((test.claim((select id from sent))).updated_at, null, 'but does not touch updated_at, which end_reservation compares');
select is(test.told('claim_received'), 'owner, owner, owner', 'editing tells nobody');
select throws_ok($$select public.edit_claim_note((select id from sent), repeat('x', 301))$$, 'HG400', null, 'the limit stays');
select throws_ok($$select public.edit_claim_note(9106, 'new')$$, 'HG409', null, 'after the decision, the Note is locked');
select is((test.claim(9106)).note, 'what the owner read', 'and says what the Owner read');
select throws_ok($$update public.claims set note = 'x' where id = 9106$$, '42501', null, 'also for a direct write');

select is((select note from public.my_claims() where id = 9106), 'what the owner read', 'my_claims shows the user their Note');

select test.login('00000000-0000-0000-0000-00000000000a');
select is((select note from public.claims where id = (select id from sent)), 'Sunday', 'the Owner can read it');
select throws_ok($$select public.edit_claim_note((select id from sent), 'x')$$, 'HG404', null, 'but not change it');
select test.login('00000000-0000-0000-0000-00000000000c');
select is((select count(*) from public.claims where note is not null), 0::bigint, 'other users cannot read it');
select throws_ok($$select public.edit_claim_note((select id from sent), 'x')$$, 'HG404', null, 'or change it');
set local role anon;
select is((select count(*) from public.claims), 0::bigint, 'and visitors cannot either');
select throws_ok($$select public.send_claim(9001, 'x')$$, '42501', null, 'visitors cannot send a Claim');
select throws_ok($$select public.edit_claim_note(9106, 'x')$$, '42501', null, 'or edit a Note');

reset role;
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
select test.login('00000000-0000-0000-0000-00000000000b');
select throws_ok($$select public.edit_claim_note((select id from sent), 'let me in')$$, 'HG423', null, 'a Note is no way around a Block');
reset role;
delete from public.blocks;

-- ------------------------------------------------------------
-- Salamat
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000b');
select throws_ok('select public.say_salamat(9106)', 'HG409', null, 'no Salamat before the hand-over');
select test.login('00000000-0000-0000-0000-00000000000a');
select public.mark_item_claimed(9106);
select is(test.told('item_received'), 'ana', 'a hand-over asks the Claimant to say salamat');
select throws_ok('select public.say_salamat(9106)', 'HG404', null, 'an Owner cannot thank themselves');
select test.login('00000000-0000-0000-0000-00000000000c');
select throws_ok('select public.say_salamat(9106)', 'HG404', null, 'and nobody can for someone else');
select is(public.count_salamats('00000000-0000-0000-0000-00000000000a'), 0, 'nobody has said it yet');

select test.login('00000000-0000-0000-0000-00000000000b');
select ok(not (select said_salamat from public.my_claims() where id = 9106), 'my_claims knows that');
select public.say_salamat(9106);
select ok((select said_salamat from public.my_claims() where id = 9106), 'and that they said it');
select is(test.told('salamat_received'), 'owner', 'the Owner hears about it');
select throws_ok('select public.say_salamat(9106)', 'HG410', null, 'once for each Item');
select public.say_salamat(9107);
select is(public.count_salamats('00000000-0000-0000-0000-00000000000a'), 1, 'two from one person count as one');
select throws_ok('select public.say_salamat(9109)', 'HG404', null, 'not for a Deleted Item');

reset role;
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');
select test.login('00000000-0000-0000-0000-00000000000c');
select public.say_salamat(9108);
select is(public.count_salamats('00000000-0000-0000-0000-00000000000a'), 2, 'one from someone they blocked counts');
select is(test.told('salamat_received'), 'owner, owner', 'but does not reach them');

select is((select count(*) from public.salamats), 1::bigint, 'a user sees only the ones they gave');
select throws_ok($$insert into public.salamats (giver_id, owner_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a')$$, '42501', null, 'cannot make one up');
select throws_ok('delete from public.salamats', '42501', null, 'and cannot take one back');
select test.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*) from public.salamats), 0::bigint, 'the table tells the Owner nothing');
set local role anon;
select is(public.count_salamats('00000000-0000-0000-0000-00000000000a'), 2, 'visitors see the number');
select throws_ok('select 1 from public.salamats', '42501', null, 'but not who');
select throws_ok('select public.say_salamat(9107)', '42501', null, 'and cannot say it');
reset role;

-- ------------------------------------------------------------
-- Saved items
-- ------------------------------------------------------------

select test.login('00000000-0000-0000-0000-00000000000b');
insert into public.saved_items (item_id) values (9001), (9002), (9007);
select is((select count(*) from public.saved_items), 3::bigint, 'a user can save Items');
delete from public.saved_items where item_id = 9002;
select is((select string_agg(item_id::text, ', ' order by item_id) from public.saved_items), '9001, 9007', 'and remove them');
select throws_ok($$insert into public.saved_items (user_id, item_id) values ('00000000-0000-0000-0000-00000000000c', 9001)$$, '42501', null, 'but not save for someone else');
select test.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*) from public.saved_items), 0::bigint, 'the Owner cannot see who saved their Item');
delete from public.saved_items;
set local role anon;
select throws_ok('select 1 from public.saved_items', '42501', null, 'and visitors cannot either');
reset role;
select is((select count(*) from public.saved_items), 2::bigint, 'nobody can remove what someone else saved');

-- A table between them whose primary key is made of its foreign keys breaks
-- every query that loads an Item with its Owner.
select is(
  (select count(*) from pg_constraint pk
   where pk.contype = 'p' and pk.connamespace = 'public'::regnamespace
     and 2 = (select count(*) from pg_constraint fk
              where fk.contype = 'f' and fk.conrelid = pk.conrelid and fk.conkey <@ pk.conkey
                and fk.confrelid in ('public.items'::regclass, 'public.profiles'::regclass)
                and not exists (select 1 from pg_constraint same where same.contype = 'f' and same.conrelid = fk.conrelid
                                and same.confrelid = fk.confrelid and same.oid <> fk.oid))),
  0::bigint, 'the API sees one link between Items and profiles');

-- ------------------------------------------------------------
-- Search
-- ------------------------------------------------------------

create function test.found(p_query text) returns text language sql as $$
  select coalesce(string_agg(id::text, ', ' order by in_title desc, id desc), 'nothing') from public.search_items('zz ' || p_query);
$$;
set local role anon;
select is(test.found('crib'), '9003, 9002', 'it reads titles and descriptions, title matches first, only Available Items');
select is(test.found('MATTRESS  Crib'), '9003, 9002', 'every word, in any order, in upper or lower case');
select is(test.found('crib wood'), 'nothing', 'and not just one of them');
select is(test.found('hair'), '9001', 'part of a word is enough');
select is(test.found('100%'), '9001', 'a % is only a %');
select is(test.found('_'), 'nothing', 'and a _ only a _');
select is(test.found(''), '9003, 9002, 9001', 'an Item without a description is found too');
select is((select string_agg(id::text, ', ') from public.search_items('zz crib') where province_code = '2' and category = 'baby'), '9002', 'and the filters still work');
reset role;

-- ------------------------------------------------------------
-- What goes, and when
-- ------------------------------------------------------------

update public.claims set status = 'rejected', updated_at = now() - interval '31 days' where id = (select id from sent);
update public.claims set updated_at = now() - interval '29 days' where id = 9106;
insert into public.claims (id, item_id, user_id, status, note, created_at) overriding system value values
  (9120, 9003, '00000000-0000-0000-0000-00000000000d', 'pending', 'still waiting', now() - interval '60 days');
select public.clean_up();
select is((select string_agg(note, ', ' order by note) from public.claims where note is not null and item_id between 9001 and 9010), 'still waiting, what the owner read', 'a Note goes 30 days after its Claim ended');
select is((select updated_at from public.claims where id = (select id from sent)), now() - interval '31 days', 'and the Claim stays as it was');

delete from public.items where id = 9107 or id = 9007;
select is(public.count_salamats('00000000-0000-0000-0000-00000000000a'), 2, 'a Salamat outlives its Item');
-- With a Chat, their profile stays without anything in it (ADR 0002).
insert into public.chats (user_low, user_high, started_by) values
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000b');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select isnt((select deleted_at from public.profiles where id = '00000000-0000-0000-0000-00000000000b'), null, 'her empty profile stays');
select is(public.count_salamats('00000000-0000-0000-0000-00000000000a'), 1, 'but not the account of who gave it');
select is((select count(*) from public.saved_items), 0::bigint, 'and neither do their Saved items');

select * from finish();
rollback;
