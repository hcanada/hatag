# Item and Claim status changes go only through SQL functions

Every change to an Item's or a Claim's status goes through one `SECURITY DEFINER` SQL function per transition: `send_claim`, `approve_claim`, `reject_claim`, `mark_item_claimed`, `cancel_reservation`, `withdraw_claim` and `delete_item`. Each function checks `auth.uid()` and its preconditions itself and runs as a single transaction. Clients cannot write `items.status`, `items.claimed_by` or `items.deleted_at`, and cannot insert or update `claims`, directly. Column privileges and RLS enforce this. Owners can still update their Items' descriptive fields directly.

We chose this because RLS can only say *who* may write a row, not *which change* is allowed. With direct writes, an Owner could move a Claimed Item back to Available, approve a Claim without the others being rejected, or un-delete an Item, and a Claimant could insert an already Approved Claim. Keeping the rules in one place also gives a single surface to test, using pgTAP.

## Considered options

- **Functions that run with the caller's permissions (`SECURITY INVOKER`), with the current RLS:** rejected. Direct table writes would still bypass every transition rule.
- **One `transition(claim_id, action)` function:** rejected. It just moves the old TypeScript `switch` into SQL.

## Consequences

- A new status change means a new SQL function and its tests, not a `.update({ status })` call in a route.
- Because these functions bypass RLS, each one must check permissions itself. Those checks are covered by pgTAP tests.
