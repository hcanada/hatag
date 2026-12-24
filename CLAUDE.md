# CLAUDE.md — Panghatag (Hatag)

## Project Overview

Community free-items platform built with Next.js 16 (App Router) + Supabase. Users post items to give away; claimants send claims; owners approve or reject them. See `PRD.md` for full product spec.

## Commands

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run lint` — ESLint (flat config, `eslint.config.mjs`)
- `npm test` — Vitest; tests sit next to the module as `*.test.ts`
- `npm run test:db` — pgTAP tests in `supabase/tests/`, against the local database (needs Docker and `npx supabase db start`)

GitHub runs all of these on every pull request and on `main` (`.github/workflows/tests.yml`). Merge only when they pass. The workflow has no secrets and never reaches dev or prod: keep it that way, because the repo is public.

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
    requests/       # Claims on the Owner's Items
    my-claims/      # Claims the user sent
    saved/          # Saved items
    messages/       # The list of Chats, and [username]/ for one Chat
    profile/        # Redirects to the own /u/ page; edit/ for the name and bio
    settings/       # Email, "Change password" and "Delete account"
    privacy/        # Privacy policy
    terms/          # Terms
    u/[username]/   # Public profile
  api/              # Route handlers (mutations; GET only for what the NavBar counts)
    upload-item/
    edit-item/[item_id]/
    delete-item/[item_id]/
    claims/         # GET: Claims waiting for the user's decision; POST: send one; PATCH: edit its Note
    requestclaim/   # Every other change to a Claim, and saying salamat
    saved/          # POST: save an Item; DELETE: remove it
    notifications/  # GET: the bell's list; PATCH: mark as read
    messages/       # GET: unread Chats; POST: send; PATCH: mark as read
    blocks/
    reports/
    profile/
    account/        # DELETE: the whole account
components/
  ui/               # shadcn/ui primitives (do not edit manually — use `npx shadcn@latest add`)
  layout/           # NavBar, BottomBar (phones), MAIN_LINKS for both, Footer, Wrapper, NavigationBar, skeletons, usePageShown(), useNavCount()
  dashboard/        # The home page: for visitors, and MemberHome for users
  items/            # Item-related components
  places/           # Location picker and filter
  auth/             # Auth forms
  claimrequest/     # Claim action buttons, the Note and the Salamat button
  notifications/    # The bell in the NavBar
  profile/          # The form for the name and bio, and SalamatCount
  reports/          # The report form, and the button on the Item page
  settings/         # The forms to change the password and delete the account
  legal/            # The frame of the privacy policy and the terms
  chats/            # The Chat itself, its menu, the Message button, the NavBar icon
  types/            # Shared TypeScript interfaces (Item, Profile, Claim, SearchParams)
lib/
  supabase/         # Server + client Supabase helpers
    server.ts       # createClient() for Server Components / Route Handlers
    client.ts       # createClient() for Client Components
  api/
    user-route.ts   # userRoute(): wrapper for every route handler; parseId()
    ids.ts          # isUserId(), isId() for IDs in a request body
    send.ts         # Browser only: send() a change to a route handler
    call-function.ts # callFunction(): calls a SQL function and maps its HG4xx codes
  auth/
    get-user-server.ts   # requireUser(), getCurrentUser() — server-side
    login-error.ts       # loginError(): words a Supabase login error
    password.ts          # changePassword(), checkCurrentPassword(), and the rules for a new one
    delete-account.ts    # deleteAccount(): the photos, then the SQL function
    safe-redirect.ts     # safeRedirect(): keeps ?redirect= after login on this site; authPath()
  chats/
    chats.ts        # Chats, Messages and Blocks
  reports/
    reports.ts      # Reports about people and Items, and their reasons
  claims/
    claims.ts       # Every Item and Claim status change, Notes and Salamat; calls the SQL functions
    group-claims.ts # groupClaims(): Claims on the same Item together
    salamat.ts      # countSalamats() and its wording
  items/
    item-fields.ts  # Rules for the form fields, and the category list
    load-item.ts    # loadItem() for anyone, loadEditableItem() for its Owner
    item-view.ts    # What an Item is to the person looking at it
    item-preview.ts # The text on link previews in other apps
    browse-items.ts # browseItems(): Browse, its filters and the search
    saved-items.ts  # Saved items
    item-draft.ts   # Browser only: the unfinished "Post an item" form
    item-images.ts  # Image rules, and every read and write of the Storage bucket
    prepare-photos.ts # Browser only: shrinks photos before upload and drops their GPS data
  legal/
    legal.ts        # Who runs Hatag, their contact email, the minimum age, the last change
  notifications/
    notifications.ts # Loads notifications, marks them read, and words them
  profile/
    profile-fields.ts # Rules for the name and bio, also used at sign-up
  places/
    places.ts       # Provinces, cities and barangays; findLocation()
    data/           # Built by scripts/build-places.mjs. Do not edit by hand
  date.ts           # Date formatting (dayjs)
  read-error.ts     # readError(): message to show for a failed API response
  utils.ts          # cn() merge utility
middleware.ts       # Auth guards + /@username rewrite
```

## Architecture Rules

- **Server Components** fetch data. **Client Components** handle interaction. Do not mix these. The one exception is `components/chats/chat.tsx`, which gets new Messages live through Supabase Realtime.
- Data fetching uses `createClient()` from `lib/supabase/server.ts` — never import the client helper in server code.
- Mutations go through **Route Handlers** (`app/api/`), not Server Actions.
- Wrap every route handler in `userRoute` (`lib/api/user-route.ts`): it answers 401 when logged out and turns a `{ ok: false, status, error }` result into the response. Check ownership before mutating, except for status changes: there the SQL function is the ownership check (ADR 0001).
- URL search params drive filtering (server-side query building, not client-side filtering).
- Soft deletes: items use `deleted_at` column. Queries must filter with `.is("deleted_at", null)`.

## Conventions

- **Imports:** Use `@/` path alias (maps to project root).
- **Types:** Shared interfaces live in `components/types/`. Do not duplicate type definitions.
- **UI components:** shadcn/ui lives in `components/ui/`. Add new ones via CLI, don't write from scratch. Then check `package.json`: the CLI may add packages this project does not need. All `@radix-ui` packages must share one version of `@radix-ui/react-focus-scope` (`npm ls` shows it), or a dropdown inside a dialog cannot get focus. That is why `react-popover` is pinned.
- **Error responses:** Use `{ error: "message" }` format with appropriate HTTP status codes.
- **File uploads:** Go through `lib/items/item-images.ts` only. Storage bucket `items`, path `<user id>/<uuid>.<ext>`, with the extension taken from the MIME type. Types jpeg/png/webp, 10MB max per file. An Item has 1–5 images, counting kept and new ones. On edit the client sends only the images it keeps; the server checks they belong to the Item and removes the rest. The `images` column stores public URLs, and only that module converts between URLs and paths. Removing an Item's images after it is deleted is best effort. Vercel refuses request bodies over about 4.5MB (local dev does not), so the forms must run every photo through `preparePhotos` first; that also removes the GPS location.
- **Photos in the forms:** Both use `usePhotos()` and `<PhotoPicker>`, which also takes dropped photos anywhere on the page. The first photo is the main one.
- **Drafts:** `lib/items/item-draft.ts` keeps what was typed into "Post an item" in the browser, per user. Whatever logs a user out must call `clearDrafts()`.
- **Mistakes in a form:** Show each at its field, and take the user to the first one with `focusField` or `focusItemError`.
- **Password fields:** Use `<PasswordField>`, which can show what was typed.
- **Text size in fields:** At least 16px on a phone (`text-base md:text-sm`), or an iPhone zooms in.
- **Item form rules:** `validateItemFields` in `lib/items/item-fields.ts` checks every field except the photos. The upload form, the edit form and both route handlers use it; the server never trusts the form's own check.
- **Categories:** The fixed list `CATEGORIES` in the same file, stored as short codes so labels can change. Show them with `categoryLabel`: Furniture; Appliances; Kitchen & Home; Electronics & Gadgets; Clothing & Shoes; Baby & Kids; Books & School Supplies; Toys & Games; Sports & Hobbies; Tools & Building Materials; Garden & Pet Supplies; Other. No food or medicine category.
- **Item location:** Province → city → barangay, picked from official place data (PSGC, April 2024) in `lib/places/`, never from a live API. The forms send the city and barangay codes, and the server looks up the names. Items store both, because 114 city and town names are not unique; filter by code. Items from before the picker have no codes until they are edited. To update the data, follow `scripts/build-places.mjs`; the source package puts independent cities such as Cebu City under the wrong province, and the script corrects that. Metro Manila is listed with the provinces. Never collect a street, postal code or map pin: Item pages are public.
- **Main links:** They are in `components/layout/main-links.ts`, for the NavBar and for the BottomBar on phones, which has no room for a fifth. Link to login or sign-up with `authPath`, so people come back to where they were.
- **Page titles:** Every page exports `metadata` with a `title`, or its browser tab only says "Hatag".
- **Home screen:** `app/manifest.ts` and `app/app-icon/` let people add Hatag to their phone, where it opens without the browser's own buttons. So every page needs a way back.
- **Fonts:** Use `font-serif` (headings) and `font-sans`. Never `var(--font-sans)` or `var(--font-serif)` in CSS: they are empty, because next/font defines its variables on `<body>`. DM Serif Display has one weight, so do not make it bold.
- **Going back:** A page that people reach from a list starts with `<BackButton fallback="...">`. The fallback is for a link that was opened directly.
- **Browse:** The Browse page and the home page list only Available Items. Reserved and Claimed Items still open from a direct link and show on their Owner's profile.
- **Search:** `search_items` finds Available Items with every word in the title or description, title matches first. It returns IDs and columns to filter by, and `browseItems` loads the Items.
- **Item cards:** `ItemsList` is a Server Component that loads which Items the user saved. The heart sits next to the card's link, not inside it.
- **Link previews:** An Item page's metadata (`itemPreview`) shows its photo, title, place and description in other apps. Never add the Owner's name to it. Other pages use `app/opengraph-image.tsx`.
- **Profiles:** Users can change only their name and bio; the database grants nothing else. Usernames are fixed, because profile and Chat links use them.
- **Passwords:** They go from the browser straight to Supabase, never through a route handler or a log.
- **Privacy policy and terms:** The policy must match what the app does. A change to what Hatag collects, shows, shares with another company, keeps or deletes also updates `/privacy`, and `LEGAL_UPDATED` in `lib/legal/legal.ts`. Both pages are drafts that no lawyer has reviewed. Never ask for a birth date: age is sensitive personal information in Philippine law.
- **Date formatting:** Use `lib/date.ts` helpers (`getDateFromNow`, `formatMonthYear`), not raw Date methods.
- **Wording on screen:** Use the `GLOSSARY.md` terms: "claim" (not "request"), "reject" (not "decline"), "reservation". For people, say "neighbor", "owner" or "the person it was reserved for", not "claimant". Say "claimed" only for an Item that was handed over. Never promise an email or a phone alert: notifications show only in the app.
- **Failed loads:** When a page's query fails, log the error and show `<LoadError />`. Never show the empty state.
- **Waiting:** Every click must show at once that it worked. `NavigationBar` does that for links, so use `<Link>` rather than `router.push` in an `onClick`. A page that loads data needs a `loading.tsx` made from `components/layout/skeletons.tsx`. A button that changes something calls `send()` (`lib/api/send.ts`), which never throws, inside `startTransition`, with `router.refresh()` or `router.push()` in a nested `startTransition`. Then `isPending` lasts until the result is on screen: disable the button and say what it does ("Approving...", not "Loading...").
- **Crashes:** `app/error.tsx` replaces a page that throws. Failed queries still use `<LoadError />`.
- **Toasts:** Use sonner (`toast.success()`, `toast.error()`).

## Supabase

- Auth env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Storage bucket: `items`
- RLS is enabled on all tables, but some policies are looser than the app's checks (see Item and Claim Flow). Server-side ownership checks are required, not optional.
- Status changes use the SQL functions `send_claim`, `approve_claim`, `reject_claim`, `mark_item_claimed`, `cancel_reservation`, `withdraw_claim` and `delete_item`. `edit_claim_note` and `say_salamat` work the same way. Call them only through `lib/claims/claims.ts`, which maps their `HG4xx` error codes to HTTP responses.
- Clients can write only the Item columns granted in `20261223000001_block_direct_status_writes.sql` and later migrations. A new Item column that the app writes needs its own `grant insert (...)` and `grant update (...)`.
- In a policy, write `(select auth.uid())`, not `auth.uid()`, which runs again for every row. Give every foreign key an index.

### Environments

- **Dev:** `Hatag dev` (`wvzctetqhvqohlxkhpxv`) — used by `.env.local` and the Supabase MCP server. Test data only.
- **Prod:** `hatag prod` (`tmzbzipuwhhlavchjuhn`) — used only by the deployed app. Keys live in the host's env vars.
- Both projects are in `ap-southeast-1` (Singapore). `vercel.json` runs the app in Singapore too (`sin1`): Vercel's default is Washington, and each query would cross the Pacific.
- Never point the MCP server or `.env.local` at prod.

### Schema changes (migrations)

All schema changes go through `supabase/migrations/`. Never change the schema in the dashboard only — prod is built from migrations.

1. `npx supabase migration new <name>` and write the SQL.
2. Apply to dev: `npx supabase db push --remote` (the CLI is linked to dev). Without `--remote` it targets whatever local database is running, which may belong to another project.
3. Test the app against dev, then commit the migration.
4. Apply to prod: `npx supabase db push --remote=tmzbzipuwhhlavchjuhn`. Do this before merging: Vercel deploys `main` to prod automatically.

`db push` applies every pending migration. When one must wait until the new app version is live (its header says so), move that file out of `supabase/migrations/` for the first push, deploy, put it back and push again.

Auth settings (Site URL, redirect URLs, SMTP, email templates) are not in migrations — change them in each project's dashboard.

## Item and Claim Flow

Domain terms are defined in `GLOSSARY.md`. Use them in code, comments and docs.

Rules (intended behaviour):

- Item: Available → Reserved (Owner approves a Claim) → Claimed (handed over). Claimed is final.
- Reserved → Available when the Owner cancels the Reservation or the Claimant withdraws the Approved Claim.
- Claim: Pending → Approved or Rejected. Approved → Completed when the Item is Claimed, or → Cancelled if the Owner ends the Reservation without a hand-over. Pending or Approved → Withdrawn when the Claimant takes it back.
- Approving a Claim rejects every other Pending Claim on that Item.
- Anyone except the Owner may send a Claim on an Available Item, unless they already have a Pending Claim on it. Earlier Rejected, Cancelled or Withdrawn Claims on the Item do not block a new one.
- When a Reservation ends without a hand-over, Rejected Claims stay Rejected.
- Owners may edit an Item only while it is Available.
- Status changes go only through SQL functions, never direct table writes (see `docs/adr/0001-status-changes-only-through-sql-functions.md`).
- Owners may delete an Item in any state. Pending Claims become Rejected and an Approved Claim becomes Cancelled.
- Only the Owner and the Claimant may learn who an Item is reserved for or was given to. The Approved or Completed Claim is the only record of it. Never store it on `items`, which everyone can read.
- A Deleted Item is a 404 for everyone, including its Owner. For 30 days, Claimants still see its title in "My claims", through the SQL function `my_claims`, because RLS hides the Item from them.

Notifications:

- The status functions insert them, in the same transaction as the change. A new status change must decide who to tell, and a test in `supabase/tests/notifications.test.sql` must cover it.
- The Owner hears about a new Claim, and when an Approved Claim is withdrawn. Withdrawing a Pending Claim tells nobody. A Claimant hears when their Claim is approved or rejected, their Reservation is cancelled, or the Item is deleted while their Claim is open. A hand-over asks the Claimant to say salamat, and a Salamat tells the Owner.
- When a Reservation is cancelled or withdrawn, the Claimants who were Rejected because that Claim was approved hear that the Item is available again. Those the Owner rejected directly do not.
- A rejection reads the same in both cases. Do not add anything a Claimant can read that shows which one it was. `end_reservation`, which `cancel_reservation` and `withdraw_claim` share, finds them by `claims.updated_at`, which `approve_claim` sets to the same time on the chosen and the rejected Claims.
- The bell loads on each page change and when the tab is shown again. It is not live.

Notes:

- Optional, up to 300 characters (`MAX_NOTE`). Only the Claimant and the Owner can read one.
- The Claimant can edit it while the Claim is Pending. The Owner then sees "Edited", but no notification.
- Never change `claims.updated_at` with it: `end_reservation` compares that, and `clean_up` counts from it.

Salamat:

- Only the Claimant of a Completed Claim can say it, once for each Item, and it cannot be taken back.
- Everyone sees how many people said it, never who: that would show who received an Item. Clients read the number from `count_salamats`, which counts people, so that one friend cannot push it up. Show nothing at zero.
- It says that people were happy, not that someone is safe. Never call it "trusted" or "verified", and do not show an Owner how many a Claimant has.

Saved items:

- Private. Never show an Owner who saved an Item, or how many people did. A change to a Saved item tells nobody.

Chat:

- Two people share one Chat, however many Items they talk about. Its page is `/messages/<username>`; link to it with `chatPath`. The first Message creates it.
- Anyone can message anyone. There is no search for people, on purpose.
- Messages are written only by the SQL function `send_message`, which checks Blocks and the limits: 20 Messages a minute and 10 new Chats a day. `send_claim` allows 3 Claims a day on the same Item, and none on the Items of someone who blocked you.
- Nobody is told that they were blocked, and nobody can see whether their Message was read. Do not add anything a client can read that shows either one; the read positions in `chats` are not granted.
- Show Messages as plain text. Links must not be clickable.
- Only an open Chat has a live connection: Supabase's free plan allows 200 at once. The icon in the NavBar counts on each page change and when the tab is shown again.

Reports:

- They are about a person (from a Chat, with a copy of the last 20 Messages) or an Item (with a copy of it). A user can send 5 a day, and one per Item. Nobody is told who reported them.
- A reported Item stays visible until someone reviews it.
- They are read only in the Supabase dashboard, in the table `reports`. To take an Item down, run `select take_down_item(<item id>);` in the SQL editor there. It ends the open Claims and tells the Claimants and the Owner. No user of the app can call it. The photos stay in Storage, as evidence, until someone deletes them there or the Owner deletes their account.
- A "Reports" page for this is planned before Hatag goes public. It should call the same function.

Deleting data:

- `delete_account` only deletes the row in `auth.users`. The trigger `handle_deleted_user` does the rest, also for an account deleted in the Supabase dashboard: it ends Reservations, tells the people involved, and deletes Items, Claims, notifications, Blocks, Saved items and Salamats. A new table with a user's data needs a line there and a test in `supabase/tests/delete_account.test.sql`.
- A deleted account keeps an empty profile while the other person still has the Chat (ADR 0002). Such a profile has `deleted_at` set: it has no page, and nobody can message it.
- SQL cannot delete files in Storage, so the app removes the photos first. An account deleted in the dashboard leaves its photos behind: delete the folder `<user id>` in the bucket `items` there.
- `clean_up` runs every day at 3:00 in the Philippines (pg_cron). It deletes Messages after 6 months, empty Chats, Notes 30 days after their Claim ended, and Items 30 days after they were Deleted, with their Claims. A Salamat outlives its Item. Reports have no time limit yet.

Accepted limit:

- The database has no length or category checks on Item fields, so a direct Supabase write can skip the shared form rules. It only affects the Owner's own Item.

## Protected Routes

Middleware guards: `/upload`, `/requests`, `/my-claims`, `/saved`, `/messages`, `/profile/edit`, `/settings`, `/items/:id/edit`. Unauthenticated users are redirected to `/login?redirect=<path>`. Logged-in users are blocked from `/login` and `/signup`.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues (`hcanada/hatag`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.
