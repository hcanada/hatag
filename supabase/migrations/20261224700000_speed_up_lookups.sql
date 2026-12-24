-- Keeps lookups fast as the tables grow. Nothing changes in who may read or
-- write what.

-- Foreign keys without an index. Without one, every lookup by that column, and
-- every delete of the row it points to, reads the whole table.
create index items_user_id_id_idx on public.items (user_id, id desc);
create index claims_user_id_idx on public.claims (user_id);
-- The two unique indexes on item_id cover only Pending and Approved Claims.
create index claims_item_id_idx on public.claims (item_id);
create index notifications_claim_id_idx on public.notifications (claim_id);
create index messages_item_id_idx on public.messages (item_id);
create index blocks_blocked_id_idx on public.blocks (blocked_id);
create index reports_reported_id_idx on public.reports (reported_id);

-- "(select auth.uid())" runs once for each query. A bare "auth.uid()" runs
-- again for every row.
alter policy "Enable insert for authenticated users only" on public.items
  with check (user_id = (select auth.uid()));

alter policy "Owners can read their items" on public.items
  using (user_id = (select auth.uid()));

alter policy "Owners can edit their Available items" on public.items
  using (
    (select auth.uid()) = user_id
    and status = 'available'
    and deleted_at is null
  )
  with check ((select auth.uid()) = user_id);

alter policy "claimant can read own claims" on public.claims
  using ((select auth.uid()) = user_id);

alter policy "Owners can see claims for their items" on public.claims
  using (
    exists (
      select 1
      from public.items
      where items.id = claims.item_id
        and items.user_id = (select auth.uid())
    )
  );

alter policy "Users can update their own profile" on public.profiles
  using ((select auth.uid()) = id and deleted_at is null)
  with check ((select auth.uid()) = id);
