# 12 · Profile page, delete chat and delete account

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** @prompt-assets/admuse-profile.png Build a profile page from the attached design with the user's details from clerk, their plan, this month's usage, and when it resets, plus links to clerk's account and subscription screens. Add the delete chat and delete account. Deleting an account removes the user's personal images, data, and clerk account in an order where a failed step can simply be tried again with clerk last. Chats they wrote in a team stay with the team, and the team's only admin can delete their account.

## Goal

A signed-in user opens `/profile` and sees who they are, the open account's plan, what they used this month and when it resets. From there they open Clerk's account and subscription windows, or sign out. They can delete one chat from the chat list. They can delete their account, which removes their personal chats, images, subscription and Clerk user. If any step fails, pressing Delete again finishes the job. Teams they were in keep working and keep their chats.

## Out of scope

- Editing name, photo, email or password in our own forms. Clerk's window does it.
- Renaming a chat, undoing a delete, exporting data, a delete button for a team with other members.
- The sweeper, `audit:credits`, and a webhook for users deleted in Clerk's dashboard.
- Notifications (the bell in the design stays as it is today).

## Decisions

Answered by the user:

- **The only admin can delete their account, and the longest-standing member becomes admin,** because a team without one can't invite or pay. Team stops renewing at the end of the paid month, so the deleted person's card isn't charged again. The new admin can subscribe with their own card.
- **A team whose only member is this person is deleted with them:** its chats, images, subscription and Clerk team. Nobody could open it again. The dialog names these teams first.
- **Deleting ends Pro at once, without a refund,** and the dialog says so. Clerk doesn't document what deleting a paying user does to the subscription, so we end it ourselves first. This replaces "refused while on Pro" in `docs/data-model.md` §6.
- **A team's chat can be deleted by the person who started it or by a team admin.** A personal chat by its owner.

Data defaults (approving this plan approves the migration):

- **`Chat.deletedAt` is new.** Deleting files takes a network call, so it can't share a transaction with the rows (invariant 5). Without a mark, someone could send a prompt into a chat whose photo is already gone.
- **A chat whose delete failed stays in the list, greyed, with "Couldn't finish deleting. Try again".** Hiding it would leave private images behind with no button to retry.
- **Deleting a chat doesn't give generations back,** or Free would be unlimited. **`UsageMonth.deletedCost` is new** and keeps the audit exact: `used = SUM(cost of jobs that didn't fail) + deletedCost`.
- **The `User` row stays, as a tombstone** holding only the Clerk id and two dates. Team rows point at it (`RESTRICT`). It also stops a session token, which lives up to 60 s after the Clerk user is gone, from creating a new chat.
- **Nothing is deleted while an ad is being made.** The user is asked to try again in a minute. Jobs that lost their server are settled first with `recover()`, so an old one can't block a delete forever.

Page defaults:

- **One page, `/profile`.** "Plan & Billing" and "Account Settings" open Clerk's windows, not pages of ours.
- **Plan and usage are the open workspace's,** as everywhere else, with a "Personal" or team name label. Name, email and sign-in methods are always the person's.
- **Usage resets on the 1st, UTC, not on the billing date** (plan 11). The two dates are shown separately and labelled. The design's ∞ becomes the real number left.
- **The large portrait and the small photo are the user's Clerk photo.** With no photo, both show their initials on mint. No stock photo is needed.
- **Delete account sits in a "Delete account" panel under Account,** since the design has no place for it. It asks the user to type `delete my account`. The server checks the words too.
- **No second sign-in check before deleting.** Rejected for now: Clerk's reverification. It would protect an unlocked laptop, but adds a second window to every retry. Easy to add later.
- **Reached from Clerk's account menu,** with a "Profile" row (`customMenuItems`), on desktop and phone.
- **The header is the one we have** (plan, generations left, account menu), not the design's "240 credits".

## Context

- Design: `prompt-assets/admuse-profile.png` (1448 × 1086).
- Code read: `lib/auth.ts`, `lib/billing.ts`, `lib/plans.ts`, `lib/data/*`, `lib/jobs/*`, `lib/cloudinary/*`, `app/(studio)/*`, `app/pricing/page.tsx`, `components/studio/*`, `components/pricing/*`, `components/ui/*`, `scripts/check-jobs.ts`, `prisma/contract.prisma`, `docs/data-model.md` §6.
- Database today (read only): the migration status is clean, 16 chats (1 in a team), no tombstones, and 8 jobs still queued or running.
- Clerk today (Muse, development): passwords and Google are on, team deletion by admins is off. **All 3 users have `delete_self_enabled: true`, so Clerk's own window already offers "Delete account" and would skip our clean up.** The switch isn't in Clerk's config API, so it is a dashboard step.
- Package source read: `customMenuItems` in `@clerk/mosaic` `switcher.types.d.ts`; `openUserProfile({ __experimental_startPath })` in `@clerk/shared` `clerk.d.ts`; `cancelSubscriptionItem`, `getUserBillingSubscription`, `deleteUser` and `deleteOrganization` in `@clerk/backend`; the delete calls in `cloudinary/lib/api.js`.
- Docs: https://clerk.com/docs/reference/backend/billing/cancel-subscription-item (`endNow`), https://clerk.com/docs/guides/billing/overview (no refunds), https://cloudinary.com/documentation/admin_api (100 ids per call, 1,000 files per prefix call, then `next_cursor`).
- To read before building, in `node_modules/next/dist/docs/app/`: `getting-started/mutating-data.md`, `getting-started/error-handling.md`, `guides/server-actions.md`, `guides/authentication-with-cache-components.md`.
- Skills: `clerk-billing`, `clerk-orgs`; load `prisma-8` before the migration. Builds on plans 04, 05, 06, 08, 10 and 11.

## Design

- **Principle:** mark, then purge, then forget. Mark the thing as going away in one transaction, delete what lives outside the database with calls that are safe to repeat, and remove last whatever is needed to try again.

- **Data:** migration `deletion`: `Chat.deletedAt DateTime?`; `UsageMonth.deletedCost Int @default(0)` with CHECK `UsageMonth_deleted_cost_within_used`: `"deletedCost" >= 0 AND "deletedCost" <= used`. Both only add columns, so existing rows are untouched.

- **Flow, delete a chat** (`deleteChat(chatId)` in `lib/data/delete-chat.ts`):
  1. [network] Settle this chat's stale jobs with `recover()`.
  2. [transaction] Set `deletedAt` where the id, `workspaceId` and permission match (author, or admin from the session's `orgRole`). Then look for a live job; if there is one, roll back and say so. A chat already marked passes, so a retry continues.
  3. [network] Delete its photos and every `generations/<id>`, failed jobs included, as `authenticated` and as `upload`, 100 ids at a time, with `invalidate`. A file that is already gone counts as done.
  4. [transaction] Lock the chat row (gone means someone finished it), add its jobs' costs to `deletedCost` per month, delete the `Chat`. Messages, assets and jobs cascade.

- **Flow, delete an account** (`lib/account/delete.ts`, named steps in this order):
  1. `settle` [network] Settle this person's stale jobs in every workspace.
  2. `mark` [transaction] Upsert the `User`, set `deletedAt`, then refuse and roll back if any of their jobs, or any job in their personal account, is live. From here every write by them is refused.
  3. `pro` [network] End their Pro subscription now (`endNow: true`). Already ended counts as done.
  4. `teams` [network + transaction] For each team they are in:
     - Only member: end its subscription now, delete its files (`teams/<orgId>/uploads/` and its `generations/<id>`), then its rows [transaction], then the Clerk team.
     - Only admin, with other members: **first** stop the renewal (`endNow: false`), **then** promote the longest-standing member. In this order, a crash between the two leaves them the only admin, so the retry does both.
     - Otherwise nothing. Clerk removes the membership in step 7.
     - Admins and members who are themselves marked as deleted don't count as admins, so two admins leaving at once can't each rely on the other.
  5. `files` [network] Delete the prefix `users/<userId>/uploads/` (also photos never sent) and every personal `generations/<id>`, as both types.
  6. `rows` [transaction] Delete their personal `Chat` rows (which cascade), then their `UsageMonth` rows. Always by `workspaceId = userId`, never by `userId`, because `userId` would match team rows.
  7. `clerk` [network] Delete the Clerk user. A 404 counts as done. The browser then signs out and goes to `/sign-up`.

  Files go before rows because the rows are the only list of which files to delete.

- **Closing the race with a send.** Today a send reads the chat, then inserts. A delete could slip between the two. So a new `lockChat()` takes the chat's row lock (`SELECT … FOR NO KEY UPDATE`, through `db.raw.sql`) and checks `deletedAt` in every transaction that queues a job: send, edit, retry and fill. `requireLiveUser()` locks the `User` row the same way. Whoever locks second sees the first one's work: a late send is refused, or the delete finds the new job and stops. Locks are always taken user first, then chat, so they can't deadlock.

- **Reads:** `getChat`, `getAdImage`, the two polls and `chatIsOpen()` treat a marked chat as not found. `listChats()` returns it with `deleting: true`, and each chat with `canDelete`.

- **Invariants:**
  - 1 Ownership: every query filters by the session's `workspaceId`. Account delete takes no id from the browser, only the session's `userId` and team ids Clerk lists for it.
  - 2 Credits: no refunds, and `deletedCost` moves in the transaction that removes the jobs.
  - 3 Idempotency: every step can run twice.
  - 4 Status: a delete never changes a job. `recover()` settles them as before.
  - 5 No transaction across a network call: they alternate.
  - 8 Deterministic ids: `generations/<id>` finds the files of jobs with no `Asset` row.
  - 9 and 10: the confirmation words and Clerk's and Cloudinary's answers go through zod, and every call has a timeout.

- **Failure modes:**

  | It stops after | What is left | What the next press does |
  |---|---|---|
  | `mark` | Signed in, can look but not write. `/profile` says "Your account isn't fully deleted yet" with **Try again** | Runs all steps |
  | `pro` | Same, on Free | Finds no paid subscription, goes on |
  | Renewal stopped, nobody promoted | They are still the only admin | Skips the renewal, promotes |
  | Some files deleted | Rows still list them all | Deletes them again, missing is fine |
  | `rows` | No personal data, Clerk user still there | Finds nothing until `clerk` |
  | `clerk` worked but the answer was lost | Everything is gone | The session is dead, so they land on sign in |

- **Trade-offs:** purge inside the request, instead of a background job. A background job survives a closed tab, but needs a queue we don't have. The cost is a wait of a few seconds, and `maxDuration = 120` on the page. Rejected: a `user.deleted` webhook, because by then the user can't sign in to retry.

## The page

New route `app/profile/page.tsx`, outside `(studio)` because it has no chat list. Same outer box as `/pricing`: `max-w-[1400px]`, `p-4 md:p-6`, `gap-6`. The frame is static, and each part that reads data starts with `requireWorkspace()` behind its own Suspense with a skeleton.

**Desktop (from `lg`)**: two columns, `minmax(0,30%)` and `minmax(0,1fr)`, `gap-10`.

- **Left, top:** `CornerFrame` with `p-5` around the portrait, `aspect-[5/6]`, `rounded-lg`, object-cover. Bottom left, "ADMUSE / CREATIVE / PROFILE" in Space Mono, uppercase, cream. Bottom right, the logo mark in cream. A low ink gradient sits behind both, because a user's photo can be light.
- **Left, bottom:** `CornerFrame` with the menu. Rows are 48 px, `rounded-md`, `border border-ink`, `gap-3`, icon 20 px, Inter medium. Profile (`User`) is yellow without a border and is the current page. Plan & Billing (`CreditCard`), Account Settings (`SlidersHorizontal`), a gap, then Sign Out (`LogOut`). A faint horizontal `Barcode` at the bottom.
- **Right, header:** h1 "My Profile" (`text-h1`, display), "Manage your account and subscription" (`text-body`). Decoration at the top right: `Glow`, a thin arc in `line-soft`, a vertical `Barcode`, one corner bracket.
- **Right, person:** photo 124 px, `rounded-xl`, with a round cream pencil button on its corner. Name (`text-h2`, display), email, `Calendar` "Member since Dec 2026". At the right, "Edit Profile" (secondary, `Pencil`). Both open Clerk's window.
- **Right, plan card** (`Panel` outlined, a row with thin dividers): plan `Pill` with "Your current plan", then `Calendar` "Next billing date" with the date in display type, then "Manage Plan" (action, `ArrowRight`).
- **Right, usage card** (same shape): "Usage" with "Your monthly generation usage", then `Layers` with the number used and "of 200 generations used", then `RotateCcw` with the number left and "left, resets Jan 1".
- **Right, Account:** h2, then a `Panel` of rows with `line-soft` dividers. Email (`Mail`). Password (`Lock`): eight dots and "Change", or "Not set" and "Set". Connected accounts (`Link2`): a pill per account with the Google mark, or "None".
- **Right, Delete account:** `Panel` with a `danger` border, one sentence on what goes, and a "Delete account" button.

**What the plan card says**

| Open account | Middle | Button |
|---|---|---|
| Free | "No billing" | "See plans" → `/pricing` |
| Pro or Team, renewing | "Next billing date" and the date | "Manage Plan" → Clerk's subscription window |
| Pro or Team, cancelled | "Ends on" and the date | the same |
| Team, not an admin | the same date | none, "A team admin manages this plan." |
| Team without a plan | "No plan yet" | "See plans" for an admin, otherwise the same note |

"Plan & Billing" in the menu does the same as this button. If Clerk doesn't answer in 3 s, the date reads "Not available right now" and the rest of the page still shows.

**Phone (390 px)**: one column. Heading, person (photo 80 px, "Edit Profile" full width), plan, usage, Account, menu, Delete account. The large portrait, arc and barcodes are hidden, since the small photo already shows the same picture. Cards stack and their dividers become horizontal. The email wraps instead of overflowing.

**Delete dialogs:** a new `components/ui/confirm-dialog.tsx` on the native `<dialog>`, as `Sheet` does. It has a title, body, Cancel (focused first), a danger button with a loading state and an error line. While it works, Esc and the backdrop don't close it.

- Chat: "Delete this chat?" "Its photo and ads are deleted for good. Generations you used are not given back." In a team it adds "Your teammates lose it too."
- Account: a list of what applies to this person. Always "Your personal chats, photos and ads". On Pro, "Your Pro plan ends now, with no refund". Per solo team, "The team <name>, because you are its only member". Per team they alone run, "<name> stays. <member> becomes its admin, and its plan stops renewing". In other teams, "Chats you wrote in <names> stay there". Then the text field.
- The "…" on a chat opens a small menu with "Delete chat". Where they may not delete it, the "…" isn't drawn.

**Proposed tokens and variants:** no new color, font or radius. `Button` gets a `danger` variant (`bg-danger text-cream`). The Google mark is `public/google.svg`, because brand colors don't belong in the tokens.

## Cost

No generations for users or for testing. Deletes are Cloudinary Admin API calls, which have an hourly limit: about 4 per chat, and about 2 per 100 images for an account.

## Steps

- [x] 1. Migration `deletion`: contract, `contract emit`, `migration plan`, read the SQL, `db migrate`. (check: `migration status` is clean, and `check:db` refuses a `deletedCost` below 0 or above `used`)
- [x] 2. `lockChat()`, the lock in `requireLiveUser()`, reads that skip marked chats, and `createUpload` refusing a marked user. (check: `check:jobs` still passes)
- [x] 3. `lib/cloudinary/delete.ts`: by ids and by prefix, both types, following `next_cursor`. (check: `check:uploads` deletes stand-ins twice, and a neighbour's file survives)
- [x] 4. `lib/data/delete-chat.ts` and its server action. (check: `check:delete -- chat`)
- [x] 5. `lib/account/clerk.ts` (person, subscription date, teams and roles) and `lib/account/delete.ts`. (check: `check:delete -- account`)
- [x] 6. `Button` danger, `ConfirmDialog`, the chat menu, and all of them on `/design-system`. (check: delete a chat in the browser, by keyboard too)
- [x] 7. `/profile`, its skeletons and `error.tsx`, the menu row, and the header shared with `/pricing`. (check: every row of the plan card table)
- [x] 8. Delete account panel and dialog, sign out, and the "not fully deleted" state. (check: a throwaway user in the browser)
- [x] 9. Screenshots at 1440 and 390 px, compare and fix. Then lint, typecheck, build and every check script.
- [x] 10. Close out: `docs/data-model.md` (§3, §4, §6, §7), AGENTS.md, the index, Result.

## Files

- Create: `app/profile/page.tsx`, `app/profile/error.tsx`, `app/profile/actions.ts`, `components/profile/*`, `components/ui/confirm-dialog.tsx`, `components/studio/chat-menu.tsx`, `lib/account/clerk.ts`, `lib/account/delete.ts`, `lib/data/delete-chat.ts`, `lib/cloudinary/delete.ts`, `scripts/check-delete.ts`, `public/google.svg`, `migrations/app/<time>_deletion/`.
- Change: `prisma/contract.prisma` and its emitted files, `lib/auth.ts` (`isAdmin` on `requireWorkspace()`), `lib/jobs/transitions.ts`, `lib/data/history.ts`, `lib/data/studio.ts`, `lib/data/types.ts`, `app/(studio)/actions.ts`, `app/(studio)/layout.tsx`, `components/studio/account-menu.tsx`, `chat-sidebar.tsx`, `chat-list-item.tsx`, `chats-drawer.tsx`, `components/pricing/pricing-header.tsx`, `components/pricing/checkout-button.tsx` (its look as a prop), `components/ui/button.tsx`, `app/design-system/*`, `scripts/check-db.ts`, `scripts/check-uploads.ts`, `package.json` (`check:delete`), `docs/data-model.md`, `AGENTS.md`.

## Acceptance criteria

- WHEN a signed-in user opens `/profile` THE APP SHALL show their Clerk name, email, photo and join month, and the open workspace's plan, use, what is left and reset date.
- WHEN they press Manage Plan, Edit Profile or Change THE APP SHALL open Clerk's matching window.
- WHEN a chat is deleted THE APP SHALL remove its rows and files and leave `used` as it was.
- WHEN a member who neither started a team chat nor is an admin calls the delete action directly THE APP SHALL refuse.
- WHEN an ad is being made THE APP SHALL delete nothing and say when to try again.
- WHEN any step of an account delete fails THE APP SHALL keep the user signed in, say so, and finish on a later press.
- WHEN an account is deleted THE APP SHALL keep every chat, image and job they made in a team that has other members.
- WHEN the only admin of a team with other members deletes their account THE APP SHALL leave it with an admin and a plan that doesn't renew.
- WHEN a deleted person's session token is still valid THE APP SHALL refuse every write.

## Verification

- `npm run check:delete` (free) makes throwaway Clerk users, teams, rows and small stand-in images, and removes them at the end:
  - **The principle:** stop the account delete after each step in turn, run it again, and end in the same place every time: no personal rows, no files, no Clerk user, tombstone kept.
  - Two deletes at once. A send racing a delete, 20 times: never a job in a deleted chat, never a job for a marked user.
  - Team chats, photos and results of the deleted person are still there, and another user's files too.
  - Only admin: the longest-standing member is promoted. Two admins at once: the team keeps one. Only member: the team is gone.
  - Another workspace's chat, a teammate's chat as a member, and a live job are all refused.
  - `used = SUM(cost) + deletedCost` after deleting a chat, also when two deletes race.
- In the browser with throwaway users: buy Pro and Team with the test card, then delete, and see in Clerk that Pro has ended and Team won't renew. The script can't buy, so this is by hand.
- `check:db`, `check:jobs`, `check:uploads`, `check:billing`, lint, typecheck, build. `/profile` at 1440 and 390 px in each plan state.
- No real account is ever used for a delete test.

## Risks and open questions

- **You need to:** in Clerk's dashboard, turn off letting users delete their own accounts, and check it for the 3 existing users. Until then Clerk's window can skip our clean up. If the switch doesn't reach existing users, I'd set it on each through Clerk's API, and ask you first.
- Clerk doesn't document deleting a team's only admin, or `deleteOrganization` while admin deletion is off. Step 5 tests both. If one is refused, I stop and ask.
- Opening Clerk's window on Security uses an experimental option. If it breaks, "Change" opens the first page.
- **Late files:** an image that finishes after its job timed out, or a photo uploaded with a signature signed just before the delete (valid an hour), can arrive after the purge. It is private or unlisted and has no row. The sweeper, still to be built, removes such files.
- If the last two members of a team delete their accounts in the same seconds, each may see the other and leave an empty team. Rare, and it holds no renewing plan.
- Deleting and signing up again gives a new Free allowance. Already true of any new email address.

## Result

`/profile` shows the person from Clerk, the open account's plan, this month's use and its reset date, and opens Clerk's account and subscription windows. A chat can be deleted from the chat list. An account can be deleted from `/profile`, and a delete that stops part way is finished by pressing again.

Browser checks with throwaway users and Clerk's test card:

- **Pro, already cancelled:** stopped on purpose after `pro`. Clerk then listed only the free plan, and `/profile` said "Your account isn't fully deleted yet". Try again finished in about 7 s and landed on `/sign-up`, signed out.
- **Team, renewing, with one admin and one member:** the member became admin, the plan showed as cancelled, and the leaver's team chat kept its 3 images.
- **Pro, renewing, and last member of that paid team:** both were gone from Clerk, with every row and file.
- **Wrong words:** the button stays off, and the server refuses them too.
- **Plan card:** Free, Pro renewing and cancelled, Team as admin and as member, and an unpaid team as admin. The unpaid member's card was seen only on `/design-system`.
- **Spent:** no generations and no real money.

What differed from the plan:

- **The chat read comes before the user lock.** With the lock first, a refused send created a `User` row. `check:jobs` caught it.
- **The dialog says "If you pay for Pro"** while a team is open, because the session only knows the open account's plan.
- **Esc on the delete dialog also closed the phone's chat drawer.** React passes a dialog's `close` event up to the dialog around it, so `ConfirmDialog` stops it.
- **Clerk's checkout and subscription buttons throw** when the team they are for is closed while they are on screen. `/pricing` had this already. `usePayerIsOpen()` guards both.
- **The error page flashed after a delete,** because the page was read once more for a user Clerk no longer had. `readProfile()` now answers null and the page shows its loading shapes.

Not tested: a photo or an ad that lands after the purge (the sweeper's job), and more than 100 images in one delete.

One-pass prompt: "Build `/profile` from the design with Clerk's data. Delete chats and accounts as mark, purge, forget: set `deletedAt` in a transaction that refuses live jobs, delete files, then rows, then the Clerk user. Lock user then chat in every transaction that queues a job. Keep team rows and the `User` tombstone. Prove it by stopping after each step and running it again."

## What we learned

To delete something that lives in several services, first stop new work, then remove things in an order where what is left always says what is still to do. Rows list the files, so files go first. The sign-in is what lets someone try again, so it goes last. With that order, "try again" is the same code run once more.
