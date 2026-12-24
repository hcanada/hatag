-- Notes on Claims, Salamat, Saved items, and a search that also reads the
-- description.
--
-- Apply it before the new version of the app is live: that version needs it,
-- and the previous one keeps working, with one exception. The previous version
-- cannot word the two new notifications, and its bell fails to open if someone
-- gets one, so merge right after.
--
-- Error codes are the usual ones (lib/claims/claims.ts).

-- ============================================================
-- Notes
-- ============================================================

-- Only the Claimant and the Owner can read a Claim, so only they see its Note.
alter table public.claims
  add column note text check (char_length(note) between 1 and 300),
  add column note_edited_at timestamptz;

-- The same as before, now with a Note. Dropped first, because a second function
-- with this name would make calls without a Note ambiguous.
drop function public.send_claim(bigint);
create function public.send_claim(p_item_id bigint, p_note text default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_note text := nullif(btrim(p_note, E' \t\r\n'), '');
  v_item public.items;
  v_claim_id bigint;
begin
  if v_user_id is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;
  if char_length(v_note) > 300 then
    raise exception 'A Note has up to 300 characters' using errcode = 'HG400';
  end if;

  select * into v_item from public.items
  where id = p_item_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Item not found' using errcode = 'HG404';
  end if;
  if v_item.user_id = v_user_id then
    raise exception 'Owners cannot claim their own Item' using errcode = 'HG403';
  end if;
  if exists (
    select 1 from public.blocks
    where blocker_id = v_item.user_id and blocked_id = v_user_id
  ) then
    raise exception 'Blocked by the Owner' using errcode = 'HG423';
  end if;
  if v_item.status <> 'available' then
    raise exception 'Item is not Available' using errcode = 'HG409';
  end if;

  begin
    insert into public.claims (item_id, user_id, status, note)
    values (p_item_id, v_user_id, 'pending', v_note)
    returning id into v_claim_id;
  exception when unique_violation then
    raise exception 'Already has a Pending Claim' using errcode = 'HG410';
  end;

  -- Every new Claim notifies the Owner, so claiming and withdrawing over and
  -- over would pester them. This counts the Claim just added.
  if (
    select count(*) from public.claims
    where item_id = p_item_id and user_id = v_user_id
      and created_at > now() - interval '1 day'
  ) > 3 then
    raise exception 'Too many Claims on this Item' using errcode = 'HG429';
  end if;

  insert into public.notifications (user_id, type, claim_id, item_title)
  values (v_item.user_id, 'claim_received', v_claim_id, v_item.title);

  return v_claim_id;
end;
$function$;

-- Changes, adds or removes the Note of a Pending Claim. After the Owner has
-- decided, it stays what they read. Tells nobody.
create function public.edit_claim_note(p_claim_id bigint, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
  v_note text := nullif(btrim(p_note, E' \t\r\n'), '');
  v_claim public.claims;
begin
  if v_me is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;
  if char_length(v_note) > 300 then
    raise exception 'A Note has up to 300 characters' using errcode = 'HG400';
  end if;

  -- The lock keeps an approval from passing in between.
  select * into v_claim from public.claims
  where id = p_claim_id and user_id = v_me
  for update;

  if not found then
    raise exception 'Claim not found' using errcode = 'HG404';
  end if;
  if v_claim.status <> 'pending' then
    raise exception 'Claim is not Pending' using errcode = 'HG409';
  end if;
  -- A Block ends contact, and this would be a way around it.
  if exists (
    select 1 from public.blocks
    join public.items on items.user_id = blocks.blocker_id
    where items.id = v_claim.item_id and blocks.blocked_id = v_me
  ) then
    raise exception 'Blocked by the Owner' using errcode = 'HG423';
  end if;

  -- Not updated_at: end_reservation compares that.
  update public.claims
  set note = v_note, note_edited_at = now()
  where id = v_claim.id and note is distinct from v_note;
end;
$function$;

-- ============================================================
-- Salamat
-- ============================================================

-- The thanks of someone who received an Item. It outlives the Item and the
-- Claim, but not the account of either person.
create table public.salamats (
  id bigint generated always as identity primary key,
  giver_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  item_id bigint references public.items (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (giver_id, item_id)
);
create index salamats_owner_id_giver_id_idx on public.salamats (owner_id, giver_id);
create index salamats_item_id_idx on public.salamats (item_id);

alter table public.salamats enable row level security;

-- Nobody else: a row says who received an Item.
create policy "Users can read the Salamats they gave"
  on public.salamats for select
  to authenticated
  using (giver_id = (select auth.uid()));

revoke all on table public.salamats from anon, authenticated;
revoke all on sequence public.salamats_id_seq from anon, authenticated;
grant select on table public.salamats to authenticated;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check check (type in (
    'claim_received',
    'claim_approved',
    'claim_rejected',
    'reservation_cancelled',
    'reservation_withdrawn',
    'item_deleted',
    'item_available_again',
    'item_taken_down',
    'item_received',
    'salamat_received',
    'own_item_taken_down',
    'claimant_left',
    'owner_left'
  ));

-- The same as before, and it now asks the Claimant to say salamat.
create or replace function public.mark_item_claimed(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_claim public.claims := public.lock_claim_for_owner(p_claim_id, 'approved');
  v_title text;
begin
  update public.items
  set status = 'claimed', updated_at = now()
  where id = v_claim.item_id and status = 'reserved'
  returning title into v_title;

  if not found then
    raise exception 'Item is not Reserved' using errcode = 'HG409';
  end if;

  update public.claims
  set status = 'completed', updated_at = now()
  where id = v_claim.id;

  insert into public.notifications (user_id, type, claim_id, item_title)
  values (v_claim.user_id, 'item_received', v_claim.id, v_title);
end;
$function$;

create function public.say_salamat(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
  v_claim public.claims;
  v_item public.items;
begin
  if v_me is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;

  select * into v_claim from public.claims
  where id = p_claim_id and user_id = v_me;
  if not found then
    raise exception 'Claim not found' using errcode = 'HG404';
  end if;
  if v_claim.status <> 'completed' then
    raise exception 'Claim is not Completed' using errcode = 'HG409';
  end if;

  select * into v_item from public.items
  where id = v_claim.item_id and deleted_at is null;
  if not found then
    raise exception 'Item not found' using errcode = 'HG404';
  end if;

  begin
    insert into public.salamats (giver_id, owner_id, item_id)
    values (v_me, v_item.user_id, v_item.id);
  exception when unique_violation then
    raise exception 'Already said salamat' using errcode = 'HG410';
  end;

  -- It counts either way, but a Block ends contact.
  if not exists (
    select 1 from public.blocks
    where blocker_id = v_item.user_id and blocked_id = v_me
  ) then
    insert into public.notifications (user_id, type, claim_id, item_title)
    values (v_item.user_id, 'salamat_received', v_claim.id, v_item.title);
  end if;
end;
$function$;

-- How many people said salamat to someone. People and not Salamats, so that one
-- friend cannot push the number up. Never says who.
create function public.count_salamats(p_owner_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $function$
  select count(distinct giver_id)::integer
  from public.salamats
  where owner_id = p_owner_id;
$function$;

-- my_claims, now with the Note, and what is needed to say salamat.
drop function public.my_claims();
create function public.my_claims()
returns table (
  id bigint,
  status text,
  created_at timestamptz,
  note text,
  item_id bigint,
  item_title text,
  item_deleted boolean,
  item_image text,
  item_city text,
  item_barangay text,
  owner_username text,
  owner_first_name text,
  said_salamat boolean
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    claims.id,
    claims.status,
    claims.created_at,
    claims.note,
    claims.item_id,
    items.title,
    items.deleted_at is not null,
    case when items.deleted_at is null then items.images[1] end,
    case when items.deleted_at is null then items.city end,
    case when items.deleted_at is null then items.barangay end,
    case when items.deleted_at is null then profiles.username end,
    case when items.deleted_at is null then profiles.first_name end,
    exists (
      select 1 from public.salamats
      where salamats.item_id = claims.item_id
        and salamats.giver_id = claims.user_id
    )
  from public.claims
  join public.items on items.id = claims.item_id
  join public.profiles on profiles.id = items.user_id
  where claims.user_id = auth.uid();
$function$;

-- ============================================================
-- Saved items
-- ============================================================

-- Private: the Owner cannot see who saved an Item, or how many people did.
--
-- The primary key must not be the two foreign keys. The API would then take the
-- table for a second link between Items and profiles, and refuse every query
-- that loads an Item with its Owner, "items(*,profiles(*))", as ambiguous.
create table public.saved_items (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  item_id bigint not null references public.items (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, item_id)
);
create index saved_items_item_id_idx on public.saved_items (item_id);

alter table public.saved_items enable row level security;

create policy "Users can read their own Saved items"
  on public.saved_items for select
  to authenticated
  using (user_id = (select auth.uid()));
create policy "Users can save Items"
  on public.saved_items for insert
  to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users can remove their own Saved items"
  on public.saved_items for delete
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.saved_items from anon, authenticated;
revoke all on sequence public.saved_items_id_seq from anon, authenticated;
grant select, delete on table public.saved_items to authenticated;
grant insert (item_id) on table public.saved_items to authenticated;

-- ============================================================
-- Search
-- ============================================================

-- The Available Items that have every word of p_query, or a longer word with it
-- inside, in their title or description. The caller sorts by in_title and id,
-- and filters by the other columns. RLS applies.
create function public.search_items(p_query text)
returns table (
  id bigint,
  in_title boolean,
  category text,
  province_code text,
  city_code text
)
language sql
stable
set search_path = ''
as $function$
  with words as (
    select word
    from regexp_split_to_table(lower(left(p_query, 100)), '\s+') as word
    where word <> ''
  )
  select
    items.id,
    -- strpos and not "like", where % and _ mean something else.
    not exists (select 1 from words where strpos(lower(items.title), word) = 0),
    items.category,
    items.province_code,
    items.city_code
  from public.items
  where items.status = 'available'
    and items.deleted_at is null
    and not exists (
      select 1 from words
      where strpos(lower(concat_ws(' ', items.title, items.description)), word) = 0
    );
$function$;

-- ============================================================
-- Deleting data
-- ============================================================

-- The same as before, with the two new tables.
create or replace function public.handle_deleted_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_item public.items;
  v_claim public.claims;
begin
  -- Items reserved for them become Available again. The Item is locked first,
  -- like in every other status change.
  for v_item in
    select * from public.items
    where status = 'reserved' and deleted_at is null and id in (
      select item_id from public.claims
      where user_id = old.id and status = 'approved'
    )
    order by id
    for update
  loop
    select * into v_claim from public.claims
    where item_id = v_item.id and user_id = old.id and status = 'approved'
    for update;

    -- The Owner may have ended the Reservation while we waited.
    if found then
      perform public.end_reservation(v_claim, 'withdrawn');
      insert into public.notifications (user_id, type, item_title)
      values (v_item.user_id, 'claimant_left', v_item.title);
    end if;
  end loop;

  -- Their own Items go, and whoever has an open Claim on one is told.
  perform 1 from public.items where user_id = old.id order by id for update;
  insert into public.notifications (user_id, type, item_title)
  select claims.user_id, 'owner_left', items.title
  from public.claims
  join public.items on items.id = claims.item_id
  where items.user_id = old.id
    and items.deleted_at is null
    and claims.status in ('pending', 'approved');
  delete from public.items where user_id = old.id;

  delete from public.claims where user_id = old.id;
  delete from public.notifications where user_id = old.id;
  delete from public.blocks where old.id in (blocker_id, blocked_id);
  delete from public.saved_items where user_id = old.id;
  delete from public.salamats where old.id in (giver_id, owner_id);

  if exists (select 1 from public.chats where old.id in (user_low, user_high)) then
    update public.profiles
    set first_name = 'Deleted',
        last_name = 'user',
        -- Chat links need one.
        username = 'deleted-' || left(replace(gen_random_uuid()::text, '-', ''), 16),
        bio = null,
        city = null,
        barangay = null,
        verified = false,
        created_at = null,
        deleted_at = now()
    where id = old.id;
  else
    delete from public.profiles where id = old.id;
  end if;

  return old;
end;
$function$;

-- The same as before, with the Notes.
create or replace function public.clean_up()
returns void
language sql
security definer
set search_path = ''
as $function$
  delete from public.messages where created_at < now() - interval '6 months';
  delete from public.chats
  where not exists (select 1 from public.messages where messages.chat_id = chats.id);

  -- Nobody is left who can open a Chat with them.
  delete from public.profiles
  where deleted_at is not null and not exists (
    select 1 from public.chats where profiles.id in (user_low, user_high)
  );

  -- Their Claims go too. Reports keep their copy.
  delete from public.items where deleted_at < now() - interval '30 days';

  -- Notes may say personal things, and nobody needs them once a Claim is over.
  -- updated_at stays as it is: it says when the Claim ended.
  update public.claims
  set note = null, note_edited_at = null
  where note is not null
    and status not in ('pending', 'approved')
    and coalesce(updated_at, created_at) < now() - interval '30 days';
$function$;

revoke execute on function
  public.send_claim(bigint, text),
  public.edit_claim_note(bigint, text),
  public.say_salamat(bigint),
  public.my_claims()
  from public, anon;
grant execute on function
  public.send_claim(bigint, text),
  public.edit_claim_note(bigint, text),
  public.say_salamat(bigint),
  public.my_claims()
  to authenticated;
revoke execute on function
  public.count_salamats(uuid),
  public.search_items(text)
  from public;
grant execute on function
  public.count_salamats(uuid),
  public.search_items(text)
  to anon, authenticated;
