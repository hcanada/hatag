# CLAUDE.md — Panghatag (Hatag)

## Project Overview

Community free-items platform built with Next.js 16 (App Router) + Supabase. Users post items to give away; claimants request them; owners approve/reject. See `PRD.md` for full product spec.

## Commands

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run lint` — ESLint (flat config, `eslint.config.mjs`)

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS v4, shadcn/ui (new-york style), Lucide icons
- **Backend:** Supabase (Auth, Postgres with RLS, Storage)
- **Utilities:** dayjs (relative dates), sonner (toasts), embla-carousel

## Project Structure

```
app/
  (auth)/           # Login, signup pages
  (dashboard)/      # All authenticated/public pages
    items/          # Browse, detail, edit pages
    upload/         # Item upload page
    requests/       # Claim requests page
    profile/        # Private profile
    u/[username]/   # Public profile
  api/              # Route handlers (POST/PATCH only)
    upload-item/
    edit-item/[item_id]/
    delete-item/[item_id]/
    claims/
    requestclaim/
components/
  ui/               # shadcn/ui primitives (do not edit manually — use `npx shadcn@latest add`)
  layout/           # NavBar, Wrapper
  items/            # Item-related components
  auth/             # Auth forms
  claimrequest/     # Claim action buttons
  types/            # Shared TypeScript interfaces (Item, Profile, Claim, SearchParams)
lib/
  supabase/         # Server + client Supabase helpers
    server.ts       # createClient() for Server Components / Route Handlers
    client.ts       # createClient() for Client Components
    image-path.ts   # Extract storage path from public URL
  auth/
    get-user-server.ts   # requireUser(), getCurrentUser() — server-side
    get-user-client.ts   # useCurrentUser() hook — client-side
  date.ts           # Date formatting (dayjs)
  utils.ts          # cn() merge utility
middleware.ts       # Auth guards + /@username rewrite
```

## Architecture Rules

- **Server Components** fetch data. **Client Components** handle interaction. Do not mix these.
- Data fetching uses `createClient()` from `lib/supabase/server.ts` — never import the client helper in server code.
- Mutations go through **Route Handlers** (`app/api/`), not Server Actions.
- Route handlers validate auth via `supabase.auth.getUser()` and check ownership before mutating.
- URL search params drive filtering (server-side query building, not client-side filtering).
- Soft deletes: items use `deleted_at` column. Queries must filter with `.is("deleted_at", null)`.

## Conventions

- **Imports:** Use `@/` path alias (maps to project root).
- **Types:** Shared interfaces live in `components/types/`. Do not duplicate type definitions.
- **UI components:** shadcn/ui lives in `components/ui/`. Add new ones via CLI, don't write from scratch.
- **Error responses:** Use `{ error: "message" }` format with appropriate HTTP status codes.
- **File uploads:** UUID-based naming (`randomUUID().ext`), validated for type (jpeg/png/webp) and size (10MB max, 5 files max). Storage bucket: `items`.
- **Date formatting:** Use `lib/date.ts` helpers (`getDateFromNow`, `formatMonthYear`), not raw Date methods.
- **Toasts:** Use sonner (`toast.success()`, `toast.error()`).

## Supabase

- Auth env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Storage bucket: `items`
- RLS is enabled on all tables, but some policies are looser than the app's checks (see Item and Claim Flow). Server-side ownership checks are required, not optional.
- Claim approval uses a Supabase RPC function `approve_claim_request`.
- Claim cancellation uses RPC `mark_claim_cancel_request`.

### Environments

- **Dev:** `Hatag dev` (`wvzctetqhvqohlxkhpxv`) — used by `.env.local` and the Supabase MCP server. Test data only.
- **Prod:** `hatag prod` (`tmzbzipuwhhlavchjuhn`) — used only by the deployed app. Keys live in the host's env vars.
- Both projects are in `ap-southeast-1` (Singapore).
- Never point the MCP server or `.env.local` at prod.

### Schema changes (migrations)

All schema changes go through `supabase/migrations/`. Never change the schema in the dashboard only — prod is built from migrations.

1. `npx supabase migration new <name>` and write the SQL.
2. Apply to dev: `npx supabase db push` (CLI linked to dev by default).
3. Test the app against dev, then commit the migration.
4. Apply to prod: `npx supabase link --project-ref tmzbzipuwhhlavchjuhn`, `npx supabase db push`, then relink to dev.

Auth settings (Site URL, redirect URLs, SMTP, email templates) are not in migrations — change them in each project's dashboard.

## Item and Claim Flow

Domain terms are defined in `GLOSSARY.md`. Use them in code, comments and docs.

Rules (intended behaviour):

- Item: Available → Reserved (Owner approves a Claim) → Claimed (handed over). Claimed is final.
- Reserved → Available when the Owner cancels the Reservation.
- Claim: Pending → Approved or Rejected. Approved → Cancelled if the Reservation ends without a hand-over.
- Approving a Claim rejects every other Pending Claim on that Item.
- After a cancelled Reservation, Claimants who were Rejected stay Rejected and may send a new Claim.
- Owners may edit an Item while it is Available or Reserved, but not once it is Claimed.
- Owners may delete an Item in any state. Pending Claims become Rejected and an Approved Claim becomes Cancelled.
- Claimants cannot withdraw a Claim (not supported yet).

Where the code does not follow these rules yet (deferred; do not change the rules to match the code):

- There is no `cancelled` Claim status. Cancelling a Reservation, or deleting a Reserved Item, records `rejected`.
- `mark_claim_cancel_request` does not check the Item's status, so the API can revert a Claimed Item to Available.
- `/api/claims` accepts Claims on Reserved and Claimed Items. The insert RLS policy on `claims` only checks `auth.uid() = user_id`.
- `edit-item` allows editing a Claimed Item. Only the UI hides the button.
- The Storage insert policy is `with check (true)`, which bypasses the API's file checks.

## Protected Routes

Middleware guards: `/upload`, `/requests`, `/items/:id/edit`. Unauthenticated users are redirected to `/login?redirect=<path>`. Logged-in users are blocked from `/login` and `/signup`.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues (`hcanada/hatag`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.
