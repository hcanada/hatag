-- Owners may edit an Item only while it is Available. Without this, an Owner
-- could change a Reserved Item after its Claimant was approved for it.
-- The status functions are not affected: they bypass RLS.

drop policy "Items update by owner" on public.items;

create policy "Owners can edit their Available items"
  on public.items for update
  to authenticated
  using (auth.uid() = user_id and status = 'available' and deleted_at is null)
  with check (auth.uid() = user_id);
