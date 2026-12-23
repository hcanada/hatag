-- Notifications: what happened to a user's Claims, or to Claims on their Items.
--
-- The status functions create them, in the same transaction as the change they
-- report (ADR 0001). This only adds things and keeps every function signature,
-- so the previous version of the app keeps working.

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in (
    'claim_received',
    'claim_approved',
    'claim_rejected',
    'reservation_cancelled',
    'item_deleted',
    'item_available_again'
  )),
  -- The recipient's own Claim, or for claim_received the Claim they received.
  claim_id bigint not null references public.claims (id) on delete cascade,
  -- A copy, because Claimants cannot read a Deleted Item.
  item_title text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_id_id_idx on public.notifications (user_id, id desc);

alter table public.notifications enable row level security;

create policy "Users can read their own notifications"
  on public.notifications for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can mark their own notifications as read"
  on public.notifications for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Only the status functions add rows. Users can change nothing but read_at.
revoke all on table public.notifications from anon, authenticated;
revoke all on sequence public.notifications_id_seq from anon, authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;

-- ============================================================
-- Status functions, now with notifications. The checks are unchanged from
-- 20261223000000_claim_status_functions.sql.
-- ============================================================

create or replace function public.send_claim(p_item_id bigint)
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

  insert into public.notifications (user_id, type, claim_id, item_title)
  values (v_item.user_id, 'claim_received', v_claim_id, v_item.title);

  return v_claim_id;
end;
$function$;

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
  set status = 'reserved', claimed_by = v_claim.user_id, updated_at = now()
  where id = v_claim.item_id and status = 'available'
  returning title into v_title;

  if not found then
    raise exception 'Item is not Available' using errcode = 'HG409';
  end if;

  -- The chosen Claim and the ones that lost to it get the same updated_at.
  -- cancel_reservation depends on that.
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

create or replace function public.reject_claim(p_claim_id bigint)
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

  insert into public.notifications (user_id, type, claim_id, item_title)
  select v_claim.user_id, 'claim_rejected', v_claim.id, title
  from public.items where id = v_claim.item_id;
end;
$function$;

create or replace function public.cancel_reservation(p_claim_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  -- Read before the update below, so updated_at is when it was approved.
  v_claim public.claims := public.lock_claim_for_owner(p_claim_id, 'approved');
  v_title text;
begin
  update public.items
  set status = 'available', claimed_by = null, updated_at = now()
  where id = v_claim.item_id and status = 'reserved'
  returning title into v_title;

  if not found then
    raise exception 'Item is not Reserved' using errcode = 'HG409';
  end if;

  update public.claims
  set status = 'cancelled', updated_at = now()
  where id = v_claim.id;

  insert into public.notifications (user_id, type, claim_id, item_title)
  values (v_claim.user_id, 'reservation_cancelled', v_claim.id, v_title);

  -- Tell the Claimants who lost to this Claim, but not those the Owner turned
  -- down directly. Nothing stores the difference, because Claimants can read
  -- their own Claims and the app does not tell them which one it was.
  insert into public.notifications (user_id, type, claim_id, item_title)
  select user_id, 'item_available_again', id, v_title
  from public.claims
  where item_id = v_claim.item_id
    and status = 'rejected'
    and updated_at = v_claim.updated_at;
end;
$function$;

create or replace function public.delete_item(p_item_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_item public.items;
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
  if v_item.user_id <> v_user_id then
    raise exception 'Not the Owner of this Item' using errcode = 'HG403';
  end if;

  update public.items
  set deleted_at = now(), updated_at = now()
  where id = p_item_id;

  with ended as (
    update public.claims
    set status = case status when 'pending' then 'rejected' else 'cancelled' end,
        updated_at = now()
    where item_id = p_item_id and status in ('pending', 'approved')
    returning id, user_id
  )
  insert into public.notifications (user_id, type, claim_id, item_title)
  select user_id, 'item_deleted', id, v_item.title from ended;
end;
$function$;

-- ============================================================
-- The Claims a user has sent
-- ============================================================

-- RLS hides Deleted Items from Claimants. This shows them the title of one
-- they claimed, and nothing else about it.
create function public.my_claims()
returns table (
  id bigint,
  status text,
  created_at timestamptz,
  item_id bigint,
  item_title text,
  item_deleted boolean,
  item_image text,
  item_city text,
  item_barangay text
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
    claims.item_id,
    items.title,
    items.deleted_at is not null,
    case when items.deleted_at is null then items.images[1] end,
    case when items.deleted_at is null then items.city end,
    case when items.deleted_at is null then items.barangay end
  from public.claims
  join public.items on items.id = claims.item_id
  where claims.user_id = auth.uid();
$function$;

revoke execute on function public.my_claims() from public, anon;
grant execute on function public.my_claims() to authenticated;
