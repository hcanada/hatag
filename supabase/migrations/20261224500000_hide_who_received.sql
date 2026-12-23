-- Removes items.claimed_by. Everyone can read `items`, so everyone could look
-- up who an Item was reserved for or given to. The Approved or Completed Claim
-- says the same, and only that Claimant and the Owner can read it.
--
-- Apply it after the new version of the app is live. The previous version
-- reads the column to tell a Claimant that an Item is reserved for them.

-- Stop if this would lose who has an Item. Deleted Items do not count: deleting
-- a Reserved one cancelled the Claim but left this column filled in.
do $$
begin
  if exists (
    select 1 from public.items
    where claimed_by is not null
      and deleted_at is null
      and not exists (
        select 1 from public.claims
        where claims.item_id = items.id
          and claims.user_id = items.claimed_by
          and claims.status in ('approved', 'completed')
      )
  ) then
    raise exception 'An Item has a claimed_by without a matching Claim';
  end if;
end;
$$;

-- Both functions are the same as before, without claimed_by.
create or replace function public.approve_claim(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_claim public.claims := public.lock_claim_for_owner(p_claim_id, 'pending');
  v_title text;
begin
  update public.items
  set status = 'reserved', updated_at = now()
  where id = v_claim.item_id and status = 'available'
  returning title into v_title;

  if not found then
    raise exception 'Item is not Available' using errcode = 'HG409';
  end if;

  -- The chosen Claim and the ones that lost to it get the same updated_at.
  -- end_reservation depends on that.
  with decided as (
    update public.claims
    set status = case when id = v_claim.id then 'approved' else 'rejected' end,
        updated_at = now()
    where item_id = v_claim.item_id and status = 'pending'
    returning id, user_id, status
  )
  insert into public.notifications (user_id, type, claim_id, item_title)
  select user_id, 'claim_' || status, id, v_title from decided;
end;
$function$;

create or replace function public.end_reservation(p_claim public.claims, p_status text)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_title text;
begin
  update public.items
  set status = 'available', updated_at = now()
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

alter table public.items drop column claimed_by;
