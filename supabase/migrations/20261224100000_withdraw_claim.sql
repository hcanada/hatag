-- Claimants can withdraw a Pending or an Approved Claim. Withdrawing an
-- Approved one ends the Reservation, like cancel_reservation does for the Owner.
--
-- This only adds things and keeps every function signature, so the previous
-- version of the app keeps working.

alter table public.claims drop constraint claims_status_check;
alter table public.claims add constraint claims_status_check
  check (status in ('pending', 'approved', 'completed', 'rejected', 'cancelled', 'withdrawn'));

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'claim_received',
    'claim_approved',
    'claim_rejected',
    'reservation_cancelled',
    'reservation_withdrawn',
    'item_deleted',
    'item_available_again'
  ));

-- Shared by cancel_reservation and withdraw_claim. Makes the Item Available,
-- gives the Approved Claim its new status, and tells the Claimants who lost to
-- it. The caller has locked the Item and checked the permissions, and passes
-- the Claim as it was before any change. Returns the Item's title.
create function public.end_reservation(p_claim public.claims, p_status text)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_title text;
begin
  update public.items
  set status = 'available', claimed_by = null, updated_at = now()
  where id = p_claim.item_id and status = 'reserved'
  returning title into v_title;

  if not found then
    raise exception 'Item is not Reserved' using errcode = 'HG409';
  end if;

  update public.claims
  set status = p_status, updated_at = now()
  where id = p_claim.id;

  -- Not those the Owner turned down directly. approve_claim gave the chosen
  -- Claim and the ones that lost to it the same updated_at. Nothing stores the
  -- difference, because Claimants can read their own Claims and the app does
  -- not tell them which one it was.
  insert into public.notifications (user_id, type, claim_id, item_title)
  select user_id, 'item_available_again', id, v_title
  from public.claims
  where item_id = p_claim.item_id
    and status = 'rejected'
    and updated_at = p_claim.updated_at;

  return v_title;
end;
$function$;

create or replace function public.cancel_reservation(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_claim public.claims := public.lock_claim_for_owner(p_claim_id, 'approved');
  v_title text := public.end_reservation(v_claim, 'cancelled');
begin
  insert into public.notifications (user_id, type, claim_id, item_title)
  values (v_claim.user_id, 'reservation_cancelled', v_claim.id, v_title);
end;
$function$;

create function public.withdraw_claim(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_claim public.claims;
  v_title text;
begin
  if v_user_id is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;

  -- The Item first, like every other status change, so that they queue up
  -- instead of deadlocking.
  select items.user_id into v_owner_id
  from public.items
  where items.id = (select item_id from public.claims where id = p_claim_id)
    and items.deleted_at is null
  for update;

  if not found then
    raise exception 'Claim not found' using errcode = 'HG404';
  end if;

  -- Read the Claim only now: the Owner may have decided while we waited.
  select * into v_claim from public.claims where id = p_claim_id for update;

  if v_claim.user_id <> v_user_id then
    raise exception 'Not the Claimant of this Claim' using errcode = 'HG403';
  end if;

  if v_claim.status = 'pending' then
    update public.claims
    set status = 'withdrawn', updated_at = now()
    where id = v_claim.id;
  elsif v_claim.status = 'approved' then
    v_title := public.end_reservation(v_claim, 'withdrawn');

    insert into public.notifications (user_id, type, claim_id, item_title)
    values (v_owner_id, 'reservation_withdrawn', v_claim.id, v_title);
  else
    raise exception 'Claim is already %', v_claim.status using errcode = 'HG409';
  end if;
end;
$function$;

revoke execute on function public.end_reservation(public.claims, text)
  from public, anon, authenticated;
revoke execute on function public.withdraw_claim(bigint) from public, anon;
grant execute on function public.withdraw_claim(bigint) to authenticated;
