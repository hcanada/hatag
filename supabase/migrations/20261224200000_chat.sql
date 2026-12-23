-- Chat: one ongoing Chat per pair of users, with Blocks, Reports and limits.
--
-- This only adds things, and send_claim gets two more checks. my_claims() is
-- replaced by a version with one more column. The previous version of the app
-- keeps working.
--
-- New error codes, mapped to HTTP responses in lib/chats/chats.ts and
-- lib/claims/claims.ts:
--   HG400 the text is empty or too long
--   HG423 one of the two users has blocked the other
--   HG429 too many Messages, Claims or Reports in a short time
--   HG430 too many new Chats today

-- ============================================================
-- Tables
-- ============================================================

-- The pair is stored in a fixed order, so there can be only one Chat for it.
create table public.chats (
  id bigint generated always as identity primary key,
  user_low uuid not null references public.profiles (id) on delete cascade,
  user_high uuid not null references public.profiles (id) on delete cascade,
  started_by uuid not null,
  -- The newest Message each of them has seen. Not readable by clients, because
  -- the app does not tell people whether their Message was seen.
  low_read_id bigint not null default 0,
  high_read_id bigint not null default 0,
  created_at timestamptz not null default now(),
  constraint chats_pair_key unique (user_low, user_high),
  constraint chats_pair_order check (user_low < user_high)
);

create index chats_user_high_idx on public.chats (user_high);
create index chats_started_by_idx on public.chats (started_by, created_at);

create table public.messages (
  id bigint generated always as identity primary key,
  chat_id bigint not null references public.chats (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  -- The Item the sender was looking at when they wrote. The title is a copy,
  -- because the Item may be Deleted later.
  item_id bigint references public.items (id) on delete set null,
  item_title text,
  created_at timestamptz not null default now()
);

create index messages_chat_id_id_idx on public.messages (chat_id, id desc);
create index messages_sender_id_created_at_idx on public.messages (sender_id, created_at);

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);

-- Read only in the Supabase dashboard. Kept when an account is deleted.
create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid references public.profiles (id) on delete set null,
  reported_id uuid references public.profiles (id) on delete set null,
  reason text not null check (reason in ('scam', 'harassment', 'spam', 'other')),
  details text check (char_length(details) <= 500),
  -- A copy of the Chat's latest Messages, oldest first.
  messages jsonb not null,
  created_at timestamptz not null default now()
);

create index reports_reporter_id_idx on public.reports (reporter_id, created_at);

-- ============================================================
-- Access
-- ============================================================

alter table public.chats enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

revoke all on table public.chats, public.messages, public.blocks, public.reports
  from anon, authenticated;
revoke all on sequence public.chats_id_seq, public.messages_id_seq, public.reports_id_seq
  from anon, authenticated;

create policy "Users can read their own Chats"
  on public.chats for select
  to authenticated
  using ((select auth.uid()) in (user_low, user_high));
grant select (id, user_low, user_high, created_at) on table public.chats to authenticated;

-- Supabase Realtime uses this policy too, to decide who gets a new Message.
create policy "Users can read the Messages in their own Chats"
  on public.messages for select
  to authenticated
  using (exists (
    select 1 from public.chats
    where chats.id = messages.chat_id
      and (select auth.uid()) in (chats.user_low, chats.user_high)
  ));
grant select on table public.messages to authenticated;

-- Nobody can see that they were blocked.
create policy "Users can read their own Blocks"
  on public.blocks for select
  to authenticated
  using (blocker_id = (select auth.uid()));
create policy "Users can block others"
  on public.blocks for insert
  to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "Users can unblock others"
  on public.blocks for delete
  to authenticated
  using (blocker_id = (select auth.uid()));
grant select, delete on table public.blocks to authenticated;
grant insert (blocked_id) on table public.blocks to authenticated;

alter publication supabase_realtime add table public.messages;

-- ============================================================
-- Functions. Each one checks auth.uid() itself, like the status functions.
-- ============================================================

create function public.send_message(p_to uuid, p_body text, p_item_id bigint default null)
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
  perform 1 from public.profiles where id = v_me for no key update;

  if not exists (select 1 from public.profiles where id = p_to) then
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

-- Marks the Messages in a Chat as read, up to the newest one the user was shown.
create function public.mark_chat_read(p_with uuid, p_newest_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
  v_newest_id bigint;
begin
  if v_me is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;

  -- Never past the Chat's own newest Message, or later ones would look read.
  select max(messages.id) into v_newest_id
  from public.messages
  join public.chats on chats.id = messages.chat_id
  where chats.user_low = least(v_me, p_with)
    and chats.user_high = greatest(v_me, p_with)
    and messages.id <= p_newest_id;

  update public.chats
  set low_read_id = case when user_low = v_me then greatest(low_read_id, v_newest_id) else low_read_id end,
      high_read_id = case when user_high = v_me then greatest(high_read_id, v_newest_id) else high_read_id end
  where user_low = least(v_me, p_with) and user_high = greatest(v_me, p_with);
end;
$function$;

create function public.my_chats()
returns table (
  user_id uuid,
  username text,
  first_name text,
  last_name text,
  last_message text,
  last_message_is_mine boolean,
  last_message_at timestamptz,
  unread boolean
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    profiles.id,
    profiles.username,
    profiles.first_name,
    profiles.last_name,
    latest.body,
    latest.sender_id = auth.uid(),
    latest.created_at,
    latest.sender_id <> auth.uid()
      and latest.id > case when chats.user_low = auth.uid() then chats.low_read_id else chats.high_read_id end
  from public.chats
  join public.profiles
    on profiles.id = case when chats.user_low = auth.uid() then chats.user_high else chats.user_low end
  cross join lateral (
    select * from public.messages
    where messages.chat_id = chats.id
    order by messages.id desc
    limit 1
  ) latest
  where auth.uid() in (chats.user_low, chats.user_high);
$function$;

create function public.report_user(p_user_id uuid, p_reason text, p_details text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
  v_details text := nullif(btrim(p_details, E' \t\r\n'), '');
  v_messages jsonb;
begin
  if v_me is null then
    raise exception 'Not logged in' using errcode = 'HG401';
  end if;
  if p_reason is null
    or p_reason not in ('scam', 'harassment', 'spam', 'other')
    or char_length(v_details) > 500 then
    raise exception 'Invalid Report' using errcode = 'HG400';
  end if;

  select jsonb_agg(
    jsonb_build_object(
      'from', case when latest.sender_id = v_me then 'reporter' else 'reported' end,
      'username', profiles.username,
      'body', latest.body,
      'item_title', latest.item_title,
      'sent_at', latest.created_at
    ) order by latest.id
  ) into v_messages
  from (
    select messages.* from public.messages
    join public.chats on chats.id = messages.chat_id
    where chats.user_low = least(v_me, p_user_id)
      and chats.user_high = greatest(v_me, p_user_id)
    order by messages.id desc
    limit 20
  ) latest
  join public.profiles on profiles.id = latest.sender_id;

  if v_messages is null then
    raise exception 'Chat not found' using errcode = 'HG404';
  end if;

  perform 1 from public.profiles where id = v_me for no key update;
  if (
    select count(*) from public.reports
    where reporter_id = v_me and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'Too many Reports' using errcode = 'HG429';
  end if;

  insert into public.reports (reporter_id, reported_id, reason, details, messages)
  values (v_me, p_user_id, p_reason, v_details, v_messages);
end;
$function$;

revoke execute on function
  public.send_message(uuid, text, bigint),
  public.mark_chat_read(uuid, bigint),
  public.my_chats(),
  public.report_user(uuid, text, text)
  from public, anon;
grant execute on function
  public.send_message(uuid, text, bigint),
  public.mark_chat_read(uuid, bigint),
  public.my_chats(),
  public.report_user(uuid, text, text)
  to authenticated;

-- ============================================================
-- send_claim, now with Blocks and a limit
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
    insert into public.claims (item_id, user_id, status)
    values (p_item_id, v_user_id, 'pending')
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

-- ============================================================
-- my_claims, now with the Owner's username to start a Chat with them
-- ============================================================

drop function public.my_claims();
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
  item_barangay text,
  owner_username text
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
    case when items.deleted_at is null then items.barangay end,
    case when items.deleted_at is null then profiles.username end
  from public.claims
  join public.items on items.id = claims.item_id
  join public.profiles on profiles.id = items.user_id
  where claims.user_id = auth.uid();
$function$;

revoke execute on function public.my_claims() from public, anon;
grant execute on function public.my_claims() to authenticated;
