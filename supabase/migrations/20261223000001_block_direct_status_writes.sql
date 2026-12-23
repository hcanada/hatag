-- Step B of two: remove the write paths that bypass the status functions.
-- See docs/adr/0001-status-changes-only-through-sql-functions.md.
--
-- DO NOT apply this to prod until the app version that calls the functions
-- from step A (20261223000000) is deployed. The previous version writes these
-- columns directly and calls the functions dropped below.

-- The previous app version may have recorded more hand-overs since step A.
update public.claims
set status = 'completed', updated_at = now()
from public.items
where items.id = claims.item_id
  and items.status = 'claimed'
  and claims.status = 'approved';

drop function public.approve_claim_request(bigint, bigint);
drop function public.mark_claim_cancel_request(bigint, bigint);

-- Claims: read only. The select policies still decide who sees which rows.
drop policy "Users can create claims" on public.claims;
drop policy "user owner can update the claim status approve reject request" on public.claims;

revoke all on table public.claims from anon, authenticated;
grant select on table public.claims to anon, authenticated;
revoke all on sequence public.claims_id_seq from anon, authenticated;

-- Items: Owners write the descriptive fields only. A new descriptive column
-- needs its own grant here before the app can write it.
revoke all on table public.items from anon, authenticated;
grant select on table public.items to anon, authenticated;
grant insert (user_id, title, description, category, images, city, barangay)
  on table public.items to authenticated;
grant update (title, description, category, images, city, barangay, updated_at)
  on table public.items to authenticated;
revoke all on sequence public.items_id_seq from anon;
