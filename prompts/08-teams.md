# 08 · Teams

Status: done

**Request:** Add teams with clerk organizations using the clerk skills. From the account menu, a user can create a team, invite people, accept invitations, and switch between personal and their teams. Everything they make belongs to whichever one is open in their session. Teammates see and continue the team's chats with each prompt showing who sent it, and chats from anywhere else are not found. Keep everyone's existing chats as their personal ones.

## Goal

From the account menu, a signed-in user creates a team, invites people by email, accepts invitations, and switches between their personal account and their teams. New chats, photos, ads and usage belong to the one that is open. Every member of a team sees the team's chats and can continue them, and each prompt shows who sent it. A chat from anywhere else is not found, even when the user belongs to the team it lives in but has another one open. All chats that exist today stay personal.

## Out of scope

- Billing for teams, and enforcing any limit. Nothing is charged today, and this plan doesn't change that.
- Moving or copying a chat between personal and a team.
- Private chats inside a team, view-only members, and custom roles. Clerk's admin and member stay.
- Live updates of what teammates type or send. A teammate's new prompt shows on the next load, send or refresh.
- Deleting a team, and deleting an account. Clerk has team deletion switched off for this app, and it stays off, because nothing would clean up the team's chats and images yet.

## Decisions

Answered by the user:

- **The account menu becomes Clerk's `<Switcher />`, from `@clerk/nextjs/preview`.** It is one menu with the teams, the invitations waiting for you, Create, Invite, Settings and Sign out. Clerk labels it experimental, so a Clerk upgrade may change it. We pin `@clerk/nextjs` 7.15.3 exactly, which pins the preview too, and it needs no new dependency. The fallback is the stable `<UserButton />` with our own rows built from `useOrganizationList()`. The stable `<OrganizationSwitcher />` would be a second menu beside the account menu, which isn't what was asked.
- **No `Workspace` table, which changes the sketch in `docs/data-model.md` §8.** Rows get a `workspaceId`: the Clerk user id for personal, or the Clerk organization id for a team. A table would hold nothing but that id. It would also need an `INSERT … SELECT` in the migration, which Prisma 8's builder can't write (prisma/orm#30488). Without the table, every existing row is filled from its own `userId`.

Defaults picked:

- **`userId` stays on every row and now means who made it.** `workspaceId` decides who may see it.
- **Every member can do everything in a chat:** send, edit, retry and select. The selected ad is shared, so one member's pick shows for all.
- **Usage is counted per workspace** (agreed in `docs/data-model.md` §8). A team has its own month, separate from its members' personal ones. The credits pill shows the open one.
- **Idempotency keys are unique per workspace.** Two teammates pressing Retry on one failed ad must make one job, not two paid ones.
- **Names come from Clerk each time a team chat is read, and are never stored** (AGENTS.md: never copy email or name). Clerk's name fields are optional here, so the label is the full name, otherwise the email address. Your own prompts say "You". If Clerk can't answer or the account is gone, it says "Teammate". Personal chats show no names.
- **Initials, not profile photos,** in the prompt's avatar circle. This avoids allowing another image host.
- **A team's photos upload to `teams/<orgId>/uploads/`.** Personal ones stay in `users/<userId>/uploads/`. Deleting an account will one day delete that user folder, and it must not take a team's photos with it.
- **The word is "team" everywhere.** Clerk's text says "organization", so we override it with `localization`.
- **Switching always lands on `/`,** because the chat that was open belongs to the other workspace.
- **Accepting an invitation adds the team to the menu.** We don't switch to it automatically.
- **No Clerk settings change.** Organizations are already on, personal accounts are allowed, and slugs are off. Teams are capped at 5 members, which is this app's current setting.

## Context

- Skills: `clerk-orgs`, `clerk-nextjs-patterns`, `prisma-8` (`references/migrations.md`).
- Docs: https://clerk.com/docs/nextjs/guides/organizations/overview.md, https://clerk.com/docs/nextjs/reference/components/organization/organization-switcher.md, https://clerk.com/docs/guides/organizations/add-members/invitations. Package source: `node_modules/@clerk/mosaic/dist/features/switcher/` and its README. Read `node_modules/next/dist/docs/` for `refresh` and Cache Components before building.
- Facts from them:
  - `auth()` returns `orgId`, which is empty when the personal account is open.
  - **Each browser tab remembers its own open team, but the session cookie is one per browser** and follows the active tab. So a request can carry a different team from the one its page was drawn for.
  - The switcher shows pending invitations with a button to accept them. Create, Invite and Settings open Clerk's normal modals.
  - An emailed link opens Clerk's hosted sign-in, or the app's `/` when already signed in.
  - Only admins can invite. The person who creates a team is its admin.
  - One `prisma db migrate` run is one Postgres transaction, so a failure leaves the database as it was.
- Read from the live systems, nothing changed: the database is at `init` with 4 users, 14 chats, 26 messages, 31 assets, 29 generations and 5 usage months. The app isn't deployed.
- Read in the repo: `lib/auth.ts`, `lib/data/`, `lib/jobs/`, `lib/cloudinary/uploads.ts`, `app/(studio)/`, `components/studio/`, `scripts/`, `prisma/`.
- Builds on plans 03 (Clerk), 04 (tables), 05 (uploads), 06 and 07 (jobs, versions).

## Design

- **Principle:** separate *whose it is* from *who did it*. One id, taken only from the session, decides access. Another records the author.

- **Data:** one migration, `teams`.
  - `Chat`, `Message`, `Asset`, `Generation`: new required `workspaceId text`, filled from the row's own `userId`.
  - `UsageMonth.userId` is **renamed** to `workspaceId`, so its rows are kept. The key becomes `(workspaceId, month)`, and its foreign key to `User` goes.
  - Composite keys move from `userId` to `workspaceId`: `UNIQUE Chat(id, workspaceId)`. `Message`, `Asset` and `Generation (chatId, workspaceId) → Chat`. `Generation (workspaceId, usageMonth) → UsageMonth`.
  - Unique keys: `(workspaceId, idempotencyKey)` on `Message` and `Generation`. Sidebar index: `Chat (workspaceId, updatedAt DESC)`.
  - `userId → User` on all four tables with `onDelete: Restrict`. Today, deleting a user cascades to their chats. That would delete chats their team still uses.
  - New CHECK on all four, `<Table>_personal_is_own`: `left("workspaceId", 4) = 'org_' OR "workspaceId" = "userId"`. The database itself refuses a row that puts one person's work in another's personal account.

- **Flow, every request:** `requireWorkspace()` replaces `requireUserId()` on the first line of every page, layout part, action and route. It reads `auth()` once and returns `{ userId, workspaceId: orgId ?? userId }`. Neither id is ever read from the browser to decide access. Every query in `lib/data/` and `lib/jobs/` filters by `workspaceId`, and `userId` is only written.

- **Flow, new chat, and the stale tab:** the page passes the workspace it was drawn for. `createUpload` and `sendPrompt` compare it with the session's, and refuse if they differ: "You switched accounts in another tab. Reload this page to continue here." It is only compared, never used for access. Requests about an existing chat don't need it, because the chat isn't found in the wrong workspace. `NewAdForm` is keyed by workspace, so a half-finished draft doesn't follow a switch.

- **Flow, read a team chat:**
  1. Read the chat by `id` and `workspaceId`. Nothing found gives the same not-found page as today.
  2. [network call] Ask Clerk for the authors of its messages, in one request with a 3 s timeout. The ids come from rows already allowed, so this covers people who have left the team too.
  3. A failure is logged, and the names read "Teammate". The chat always opens.

- **Flow, jobs:** jobs run by `workspaceId`. A result's `userId` is the person who asked for the job, and `claim()` still refuses if that person's account is being deleted. A retry's `userId` is whoever pressed it. Polling and recovery work for any member with the chat open.

- **Invariants:**
  - 1 changes its wording: filter by the session's `workspaceId`. Not in this workspace and not found still look the same.
  - 2 isn't exercised, because nothing is charged. The counter that billing will use is now per workspace.
  - 3 is per workspace, which is stronger for retries.
  - 4 to 8 are unchanged. Results stay at `generations/<id>`.
  - 9: the expected workspace is validated with zod, and Clerk's answer is reduced to id, name and email.
  - 10: the Clerk call has a timeout and is a read.

- **Failure modes:**
  - The migration fails: it all rolls back. A backup is taken first.
  - Old code running against the new tables fails on every write, so the dev server is stopped first and the code ships in the same step.
  - Someone is removed from a team: their session token can still name the team until it refreshes, about a minute. Jobs they started finish, and belong to the team. Signed image URLs they already loaded keep working, as they do today.
  - Someone leaves the team that is open: Clerk falls back to personal, and they land on `/`.
  - Two members send at once: both messages are saved. The first ad to finish is selected, as in plan 06.
  - A teammate edits an ad while another picks a different one: the pick wins, as in plan 07.

- **Trade-offs:** the session decides the workspace, not a team slug in the URL. Slugs would make links say which team they need and remove the stale-tab problem, but they change every route, and the request says the session decides. The cost is that a teammate's link to a chat is not found until you open that team. The not-found page says so in general words, the same for everyone.

### UI

No design was attached. Everything uses existing tokens.

- **Account menu:** the same two places, the bottom of the sidebar (and phone drawer) and the header avatar. The sidebar shows the open team's name, or your own. Its stylesheet goes in the `clerk` layer, and its `--cl-*` variables point at our tokens. The page sets `color-scheme: light`, which the component needs.
- **Prompts in a team chat:** the mono line above the text starts with the sender, for example `ANA RUIZ` or `YOU · BACKGROUND · AD 2`. The mint circle shows initials. Screen readers hear the name in place of "You:".
- **Not found:** "This chat isn't here." and "It may belong to another account or team, or the link is wrong. Switch from the account menu to check." The New chat button stays.
- **Empty sidebar in a team:** "No team chats yet. Start one with New chat."
- **`/design-system`:** a prompt from a teammate, one from you, and one with a long email address.

## Cost

- Users pay nothing new. Teams, invitations and switching use no generations.
- **Tests make 3 real images:** one prompt in a team chat (2 ads, about 12 of the add-on's 50 credits a month) and one Background by the second member (0.23 account credits). The balance is checked first, and testing stops and asks if it is below 12.
- A few Clerk test users and one test team are made in the development instance, then removed.

## Steps

- [x] 1. **Rehearse the migration.** Edit the contract, `contract emit`, then `migration plan --name teams` with `--rename UsageMonth.userId:UsageMonth.workspaceId` and `--backfill` for the four new fields. Fill the transforms with `workspaceId = userId`, read the SQL, and apply it to a throwaway `npx create-db` database holding only sample rows seeded at `init`. (check: same row counts, every `workspaceId` equals `userId`, every CHECK and index is in the SQL)
- [x] 2. **Code for the new shape:** `requireWorkspace()`, `lib/data/`, `lib/jobs/`, upload folders, actions, the route, pages and the seed. (check: typecheck, and no `requireUserId` left)
- [x] 3. **Checks:** update `check:db`, `check:jobs` and `check:uploads`, and add a `teams` part to `check:jobs`. (check: all pass on the throwaway database)
- [x] 4. **Migrate the real database.** Stop the dev server, save all rows to a JSON file outside the repo, and run `db migrate`. (check: counts and ids match the backup, `migration status` is clean, and a signed-in user sees their old chats)
- [x] 5. **Account menu:** `<Switcher />`, its theme and the "team" wording, landing on `/`. (check: create, invite, accept, switch and leave in the browser, and the sidebar and credits change without a manual reload)
- [x] 6. **Senders:** `lib/data/authors.ts`, the view type, the bubble, and `/design-system`. (check: two members in one chat, and the "Teammate" fallback with Clerk's call forced to fail)
- [x] 7. **Stale tab and not found:** the expected workspace, its message, and the new copy. (check: two tabs, two workspaces, and nothing saved in the wrong one)
- [x] 8. **The real images, documents and final checks:** update `docs/data-model.md`, then lint, typecheck and build. Remove the test users, the team and their rows.

## Files

- Create: `lib/data/authors.ts`, `migrations/app/<timestamp>_teams/` and its snapshot.
- Change: `prisma/contract.prisma` (and emitted files), `prisma/seed.ts`, `lib/auth.ts`, `lib/data/studio.ts`, `lib/data/types.ts`, `lib/jobs/run.ts`, `lib/jobs/transitions.ts`, `lib/cloudinary/uploads.ts`, `app/layout.tsx`, `app/globals.css`, `app/(studio)/` (`layout`, `page`, `actions`, `chat/[chatId]/page`, `chat/[chatId]/not-found`), `app/api/messages/[messageId]/route.ts`, `components/auth/appearance.ts`, `components/studio/` (`account-menu`, `chat-sidebar`, `chats-drawer`, `message-bubble`, `studio-chat`, `new-ad-form`, `use-photo-upload`, `form-state`), `app/design-system/studio-demos.tsx`, `scripts/check-db.ts`, `scripts/check-jobs.ts`, `scripts/check-uploads.ts`, `docs/data-model.md`, `prompts/README.md`.

## Acceptance criteria

- WHEN a signed-in user opens the account menu THE APP SHALL let them create a team, invite people to one they run, accept an invitation, and switch between personal and their teams.
- WHEN a user makes a chat, photo or ad THE APP SHALL save it under the workspace open in their session, with them as its author.
- WHEN a team is open THE APP SHALL list that team's chats and no others, and any member SHALL be able to send, edit, retry and select in them.
- WHEN a team chat is shown THE APP SHALL name the sender of every prompt.
- WHEN a user opens a chat, polls a message, or acts on an ad outside the open workspace THE APP SHALL answer exactly as for an id that doesn't exist, and write nothing.
- WHEN two members retry the same failed ad at once THE APP SHALL make one job.
- WHEN a new chat is sent from a tab drawn for another workspace THE APP SHALL refuse it and save nothing.
- WHEN the migration has run THE APP SHALL show every existing chat to its owner in their personal account, and to nobody else.
- WHEN Clerk can't return names THE APP SHALL still open the chat.

## Verification

- `npm run check:jobs -- teams`, free, on the real database. **The principle:** with members A and C, a team T and an outsider B, C continues A's chat and the row says C made it but T owns it. A, with personal open, can't find the same chat. B can't read, poll, send, edit, select or retry in it. A and C retry one failed ad five times at once and one job exists. Personal and team usage are separate rows.
- `npm run check:db`: refuses a message whose workspace isn't its chat's, and one person's row in another's personal account. Deleting a user who has rows is refused.
- `npm run check:uploads`: a team upload lands in the team's folder, and personal can't confirm it.
- Browser, with two Clerk test users (`+clerk_test` addresses): create a team, invite, accept, switch, continue the chat as the second member, then remove that member and reload after a minute. Two tabs with two workspaces. Paste a team chat's link while personal is open.
- One real emailed invitation, if the user wants to try it with an address of their own.
- Screenshots at 1440 px and 390 px: the menu open, a team chat with two senders, the not-found page, and an empty team.
- `npx prisma migration status`, `npm run lint`, `npm run typecheck`, `npm run build`.

## Risks and open questions

- **The preview menu is experimental.** Its theming is barely documented, and we haven't rendered it. If it can't be made to match our tokens or breaks the build in step 5, stop and ask before using the fallback.
- **`--rename` on a primary key column together with moved foreign keys is untested.** That is why step 1 uses a throwaway database.
- **Free usage per team:** a person can create many teams, and each has its own monthly counter. Harmless while nothing is enforced, but the billing plan must decide who pays for a team before limits go live.
- **Teams of 5** is the current Clerk setting. Clerk allows up to 20 without its paid add-on.
- **Where the emailed link lands in development** is from the docs, not tried yet.

## Result

Built in steps 1 to 8. The account menu creates teams, invites, accepts and switches. Every chat, photo, ad and usage count belongs to the account or team that is open, and team prompts show who sent them.

- **Existing chats:** after the migration and again after cleanup, every row matches the backup (4 users, 14 chats, 26 messages, 31 assets, 29 generations, 5 usage months). Only `workspaceId` was added, equal to each row's `userId`.
- **Checks on the real database:** `check:db` 34, `check:jobs` 28 ads, 19 versions and 17 teams, `check:uploads` 39, all passing.
- **Browser, two Clerk test users:** create, invite, accept, switch, leave, remove, continue a teammate's chat with a real Background edit, and not found from the wrong side in both directions. A removed member lost the chat after 14 s.
- **Real images: 1 of the 3 planned** (one Background, about 0.23 account credits). The prompt with 2 ads wasn't run, because the Image Generation add-on had 6 of 50 credits left and it needs 12.

What differed from the plan:

- **The menu renders only in the browser.** Clerk's preview provider reads the clock, which broke the prerender of `/design-system`.
- **In the phone drawer, the menu opened behind the drawer** and couldn't be clicked. Clerk's `PortalProvider` now opens it inside the drawer's `<dialog>`, and `Sheet` no longer clips or keeps a `translate` once open.
- **The stale-tab refusal was tested by changing the request,** because with two real tabs Clerk put the right cookie back before the request went out.
- `withTimeout` moved to `lib/timeout.ts`, because the Clerk call uses it too.

Not tested: a new chat or prompt with real ads in a team from the browser, and where a real emailed invitation link lands.

One-pass prompt: "Add `workspaceId` (Clerk user id, or org id for a team) to Chat, Message, Asset and Generation, backfilled from `userId`, and rename `UsageMonth.userId` to it. Move the same-chat keys, idempotency keys and sidebar index to it, make `userId` the author with Restrict, and CHECK that a personal row is its owner's. `requireWorkspace()` returns `{ userId, workspaceId: orgId ?? userId }` from `auth()`, and every query filters by `workspaceId`. New-chat forms send the workspace they were drawn for, only to be compared. Use the preview `Switcher`, mounted in the browser, inside a `PortalProvider` when it sits in a `<dialog>`. Read sender names from Clerk with a timeout and a fallback."

## What we learned

"Whose is it" and "who did it" look like one question while every account has one person. Split them into two columns and sharing is easy: access asks only the first, and history shows the second. The migration is then safe too, because for everything that already exists the two answers are the same.
