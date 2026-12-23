-- Every Item and Claim status change goes through one of these functions.
-- See docs/adr/0001-status-changes-only-through-sql-functions.md.
--
-- Step A of two. This only adds things, so the previous version of the app
-- keeps working. Step B (20261223000001) removes the old write paths.

-- ============================================================
-- New Claim statuses
-- ============================================================

alter table public.claims drop constraint claims_status_check;
alter table public.claims add constraint claims_status_check
  check (status = any (array['pending', 'approved', 'completed', 'rejected', 'cancelled']));

-- Hand-overs used to leave the Claim approved.
update public.claims
set status = 'completed', updated_at = now()
from public.items
where items.id = claims.item_id
  and items.status = 'claimed'
  and claims.status = 'approved';

-- ============================================================
-- Functions
--
-- These run as their owner and bypass RLS, so each one checks auth.uid()
-- itself. Each one locks the Item row before it checks any status, so two
-- status changes on the same Item cannot interleave.
--
-- Error codes, mapped to HTTP responses in lib/claims/claims.ts:
--   HG401 not logged in
--   HG403 not allowed for this user
--   HG404 no such Item or Claim, or the Item is Deleted
--   HG409 the Item or Claim is in the wrong status
--   HG410 the user already has a Pending Claim on this Item
-- ============================================================

create function public.send_claim(p_item_id bigint)
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_item public.items;
  v_claim_id bigint;
begin
  if v_user_id is null then
    raise exception 'Not logged in' using errcode = 'HG401';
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
  if v_item.status <> 'available' then
    raise exception 'Item is not Available' using errcode = 'HG409';
  end if;

  begin
    insert into public.claims (item_id, user_id, status)
    values (p_item_id, v_user_id, 'pending')
    returning id into v_claim_id;
  exception when unique_violation then
    raise exception 'Already has a Pending Claim' using errcode = 'HG410';
  end;

  return v_claim_id;
end;
$function$;

-- Shared by the four functions that act on a Claim. Locks the Item, checks
-- that the caller owns it, and returns the Claim if it has the given status.
create function public.lock_claim_for_owner(p_claim_id bigint, p_status text)
returns public.claims
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_claim public.claims;
begin
  if v_user_id is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;

  select items.user_id into v_owner_id
  from public.items
  where items.id = (select item_id from public.claims where id = p_claim_id)
    and items.deleted_at is null
  for update;

  if not found then
    raise exception 'Claim not found' using errcode = 'HG404';
  end if;
  if v_owner_id <> v_user_id then
    raise exception 'Not the Owner of this Item' using errcode = 'HG403';
  end if;

  -- Read the Claim only now: its status may have changed while we waited
  -- for the lock.
  select * into v_claim from public.claims where id = p_claim_id for update;

  if v_claim.status <> p_status then
    raise exception 'Claim is %, not %', v_claim.status, p_status using errcode = 'HG409';
  end if;

  return v_claim;
end;
$function$;

create function public.approve_claim(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_claim public.claims := public.lock_claim_for_owner(p_claim_id, 'pending');
begin
  update public.items
  set status = 'reserved', claimed_by = v_claim.user_id, updated_at = now()
  where id = v_claim.item_id and status = 'available';

  if not found then
    raise exception 'Item is not Available' using errcode = 'HG409';
  end if;

  update public.claims
  set status = case when id = v_claim.id then 'approved' else 'rejected' end,
      updated_at = now()
  where item_id = v_claim.item_id and status = 'pending';
end;
$function$;

create function public.reject_claim(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_claim public.claims := public.lock_claim_for_owner(p_claim_id, 'pending');
begin
  update public.claims
  set status = 'rejected', updated_at = now()
  where id = v_claim.id;
end;
$function$;

-- Takes the Claim rather than the Item, so that an out-of-date page cannot
-- hand over to, or cancel, a later Reservation than the one it shows.
create function public.mark_item_claimed(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_claim public.claims := public.lock_claim_for_owner(p_claim_id, 'approved');
begin
  update public.items
  set status = 'claimed', updated_at = now()
  where id = v_claim.item_id and status = 'reserved';

  if not found then
    raise exception 'Item is not Reserved' using errcode = 'HG409';
  end if;

  update public.claims
  set status = 'completed', updated_at = now()
  where id = v_claim.id;
end;
$function$;

create function public.cancel_reservation(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_claim public.claims := public.lock_claim_for_owner(p_claim_id, 'approved');
begin
  update public.items
  set status = 'available', claimed_by = null, updated_at = now()
  where id = v_claim.item_id and status = 'reserved';

  if not found then
    raise exception 'Item is not Reserved' using errcode = 'HG409';
  end if;

  update public.claims
  set status = 'cancelled', updated_at = now()
  where id = v_claim.id;
end;
$function$;

create function public.delete_item(p_item_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
begin
  if v_user_id is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;

  select user_id into v_owner_id from public.items
  where id = p_item_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Item not found' using errcode = 'HG404';
  end if;
  if v_owner_id <> v_user_id then
    raise exception 'Not the Owner of this Item' using errcode = 'HG403';
  end if;

  update public.items
  set deleted_at = now(), updated_at = now()
  where id = p_item_id;

  update public.claims
  set status = case status when 'pending' then 'rejected' else 'cancelled' end,
      updated_at = now()
  where item_id = p_item_id and status in ('pending', 'approved');
end;
$function$;

-- Supabase grants execute on new functions to anon and authenticated by default.
revoke execute on function
  public.lock_claim_for_owner(bigint, text)
  from public, anon, authenticated;

revoke execute on function
  public.send_claim(bigint),
  public.approve_claim(bigint),
  public.reject_claim(bigint),
  public.mark_item_claimed(bigint),
  public.cancel_reservation(bigint),
  public.delete_item(bigint)
  from public, anon;

grant execute on function
  public.send_claim(bigint),
  public.approve_claim(bigint),
  public.reject_claim(bigint),
  public.mark_item_claimed(bigint),
  public.cancel_reservation(bigint),
  public.delete_item(bigint)
  to authenticated;
