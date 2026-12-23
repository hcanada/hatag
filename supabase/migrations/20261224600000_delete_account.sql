-- Users can delete their account, and old data is deleted every day.
--
-- This only adds things, so the previous version of the app keeps working. It
-- just cannot word the two new notifications, which only a deleted account sends.
--
-- New error code, mapped to an HTTP response in lib/auth/delete-account.ts:
--   HG428 the user has not just logged in with their password

-- ============================================================
-- What stays of a deleted account
-- ============================================================

-- The other person in a Chat keeps it. For them, the profile stays without
-- anything personal in it, until the last Chat is gone (ADR 0002).
alter table public.profiles add column deleted_at timestamptz;

-- handle_deleted_user decides what happens to the profile instead.
alter table public.profiles drop constraint profiles_id_fkey;

drop policy "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id and deleted_at is null)
  with check (auth.uid() = id);

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications drop constraint notifications_claim_check;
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
    'own_item_taken_down',
    'claimant_left',
    'owner_left'
  )),
  -- The last two are about a Claim that is deleted together with the account.
  add constraint notifications_claim_check check (
    (claim_id is null) = (type in ('own_item_taken_down', 'claimant_left', 'owner_left'))
  );

-- Runs for every deleted account, also one deleted in the Supabase dashboard.
create function public.handle_deleted_user()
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

create trigger on_auth_user_deleted
  before delete on auth.users
  for each row execute function public.handle_deleted_user();

-- The app has the user enter their password right before this. Checking that
-- here means that an unlocked phone is not enough to delete an account.
create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;
  if not exists (
    select 1 from jsonb_array_elements(auth.jwt() -> 'amr') as login
    where login ->> 'method' = 'password'
      and to_timestamp((login ->> 'timestamp')::bigint) > now() - interval '5 minutes'
  ) then
    raise exception 'Enter the password again' using errcode = 'HG428';
  end if;

  delete from auth.users where id = v_me;
end;
$function$;

-- Same as before, but not from or to a deleted account.
create or replace function public.send_message(p_to uuid, p_body text, p_item_id bigint default null)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
  v_body text := btrim(p_body, E' \t\r\n');
  v_chat public.chats;
  v_item public.items;
  v_message public.messages;
begin
  if v_me is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;
  if p_to = v_me then
    raise exception 'Cannot message yourself' using errcode = 'HG403';
  end if;
  if v_body is null or char_length(v_body) not between 1 and 1000 then
    raise exception 'A Message has 1 to 1000 characters' using errcode = 'HG400';
  end if;

  -- One send at a time per user, or parallel requests could pass the limits.
  -- Someone who deleted their account stays logged in for up to an hour.
  perform 1 from public.profiles
  where id = v_me and deleted_at is null
  for no key update;
  if not found then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;

  if not exists (
    select 1 from public.profiles where id = p_to and deleted_at is null
  ) then
    raise exception 'User not found' using errcode = 'HG404';
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = p_to and blocked_id = v_me)
       or (blocker_id = v_me and blocked_id = p_to)
  ) then
    raise exception 'Blocked' using errcode = 'HG423';
  end if;
  if (
    select count(*) from public.messages
    where sender_id = v_me and created_at > now() - interval '1 minute'
  ) >= 20 then
    raise exception 'Too many Messages' using errcode = 'HG429';
  end if;

  select * into v_chat from public.chats
  where user_low = least(v_me, p_to) and user_high = greatest(v_me, p_to);

  if not found then
    if (
      select count(*) from public.chats
      where started_by = v_me and created_at > now() - interval '1 day'
    ) >= 10 then
      raise exception 'Too many new Chats' using errcode = 'HG430';
    end if;

    -- The other user may be starting the same Chat right now.
    insert into public.chats (user_low, user_high, started_by)
    values (least(v_me, p_to), greatest(v_me, p_to), v_me)
    on conflict (user_low, user_high) do nothing;

    select * into v_chat from public.chats
    where user_low = least(v_me, p_to) and user_high = greatest(v_me, p_to);
  end if;

  -- Show the Item only if it belongs to one of them, and only when it is not
  -- the one the Chat was already about. Otherwise just send the text.
  if p_item_id is not null then
    select * into v_item from public.items
    where id = p_item_id and deleted_at is null and user_id in (v_me, p_to);

    if v_item.id = (
      select item_id from public.messages
      where chat_id = v_chat.id and item_id is not null
      order by id desc limit 1
    ) then
      v_item := null;
    end if;
  end if;

  insert into public.messages (chat_id, sender_id, body, item_id, item_title)
  values (v_chat.id, v_me, v_body, v_item.id, v_item.title)
  returning * into v_message;

  -- Whoever answers has seen what came before.
  update public.chats
  set low_read_id = case when user_low = v_me then v_message.id else low_read_id end,
      high_read_id = case when user_high = v_me then v_message.id else high_read_id end
  where id = v_chat.id;

  return v_message;
end;
$function$;

-- ============================================================
-- Deleting old data
-- ============================================================

create function public.clean_up()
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
$function$;

revoke execute on function
  public.handle_deleted_user(),
  public.clean_up()
  from public, anon, authenticated;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- Every day at 3:00 in the Philippines.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('clean-up', '0 19 * * *', 'select public.clean_up()');
