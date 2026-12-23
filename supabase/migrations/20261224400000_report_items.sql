-- Users can report an Item, and whoever runs Hatag can take one down.
--
-- This only adds things. The previous version of the app keeps working, as long
-- as nobody runs take_down_item: it cannot show the Owner's notification.

-- ============================================================
-- Reports are about a person (a Chat) or about an Item
-- ============================================================

alter table public.reports
  alter column messages drop not null,
  add column item_id bigint references public.items (id) on delete set null,
  -- A copy of the Item, because its Owner can edit or delete it.
  add column item jsonb,
  add constraint reports_one_subject check (num_nonnulls(messages, item) = 1);

alter table public.reports drop constraint reports_reason_check;
alter table public.reports add constraint reports_reason_check check (
  case when item is null
    then reason in ('scam', 'harassment', 'spam', 'other')
    else reason in ('scam', 'banned', 'misleading', 'other')
  end
);

create index reports_item_id_idx on public.reports (item_id);

create function public.report_item(p_item_id bigint, p_reason text, p_details text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
  v_details text := nullif(btrim(p_details, E' \t\r\n'), '');
  v_item public.items;
begin
  if v_me is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;
  if p_reason is null
    or p_reason not in ('scam', 'banned', 'misleading', 'other')
    or char_length(v_details) > 500 then
    raise exception 'Invalid Report' using errcode = 'HG400';
  end if;

  select * into v_item from public.items
  where id = p_item_id and deleted_at is null;
  if not found then
    raise exception 'Item not found' using errcode = 'HG404';
  end if;
  if v_item.user_id = v_me then
    raise exception 'Owners cannot report their own Item' using errcode = 'HG403';
  end if;

  -- One Report at a time per user, or parallel requests could pass the checks.
  perform 1 from public.profiles where id = v_me for no key update;
  if exists (
    select 1 from public.reports where reporter_id = v_me and item_id = p_item_id
  ) then
    raise exception 'Already reported' using errcode = 'HG410';
  end if;
  -- Together with the Reports from report_user.
  if (
    select count(*) from public.reports
    where reporter_id = v_me and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'Too many Reports' using errcode = 'HG429';
  end if;

  insert into public.reports (reporter_id, reported_id, reason, details, item_id, item)
  values (
    v_me, v_item.user_id, p_reason, v_details, v_item.id,
    jsonb_build_object(
      'title', v_item.title,
      'description', v_item.description,
      'category', v_item.category,
      'images', v_item.images,
      'city', v_item.city,
      'barangay', v_item.barangay,
      'status', v_item.status,
      'posted_at', v_item.created_at,
      'owner', (select username from public.profiles where id = v_item.user_id)
    )
  );
end;
$function$;

revoke execute on function public.report_item(bigint, text, text) from public, anon;
grant execute on function public.report_item(bigint, text, text) to authenticated;

-- ============================================================
-- Taking an Item down
-- ============================================================

-- The Owner's notification is the only one that is not about a Claim.
alter table public.notifications alter column claim_id drop not null;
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
    'own_item_taken_down'
  )),
  add constraint notifications_claim_check check (
    (claim_id is null) = (type = 'own_item_taken_down')
  );

-- Shared by delete_item and take_down_item. Hides the Item, ends its open
-- Claims and tells those Claimants. The caller has locked the Item and checked
-- the permissions. Returns how many Claims it ended.
create function public.remove_item(p_item public.items, p_notification text)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_ended integer;
begin
  update public.items
  set deleted_at = now(), updated_at = now()
  where id = p_item.id;

  with ended as (
    update public.claims
    set status = case status when 'pending' then 'rejected' else 'cancelled' end,
        updated_at = now()
    where item_id = p_item.id and status in ('pending', 'approved')
    returning id, user_id
  )
  insert into public.notifications (user_id, type, claim_id, item_title)
  select user_id, p_notification, id, p_item.title from ended;

  get diagnostics v_ended = row_count;
  return v_ended;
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

  perform public.remove_item(v_item, 'item_deleted');
end;
$function$;

-- For whoever runs Hatag, in the SQL editor of the Supabase dashboard:
--   select take_down_item(123);
-- No user of the app can call it, so it does not check who is asking.
create function public.take_down_item(p_item_id bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_item public.items;
  v_ended integer;
begin
  select * into v_item from public.items where id = p_item_id for update;

  if not found then
    raise exception 'There is no Item %', p_item_id;
  end if;
  if v_item.deleted_at is not null then
    raise exception 'Item % ("%") is already deleted', p_item_id, v_item.title;
  end if;

  v_ended := public.remove_item(v_item, 'item_taken_down');

  insert into public.notifications (user_id, type, item_title)
  values (v_item.user_id, 'own_item_taken_down', v_item.title);

  return format(
    'Took down Item %s ("%s") and ended %s open Claim(s). Its photos are still in Storage.',
    p_item_id, v_item.title, v_ended
  );
end;
$function$;

revoke execute on function
  public.remove_item(public.items, text),
  public.take_down_item(bigint)
  from public, anon, authenticated;
