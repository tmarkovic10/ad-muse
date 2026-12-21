# AdMuse data model

Status: agreed with the user on 2026-11-27 in a design session. Built by plan 04 (migration `init`, 2026-12-21):
`prisma/contract.prisma` is this document in Prisma 8, and `npm run check:db` proves the database enforces it.
Plan 08 (migration `teams`, 2026-12-21) added `workspaceId`. Plan 12 (migration `deletion`, 2026-12-21) added `Chat.deletedAt`
and `UsageMonth.deletedCost`. Change it only with the user, and with a migration.

**Two ids on every row (teams, plan 08).** `workspaceId` is *whose it is*: the Clerk user id for a personal account, or the Clerk
organization id (`org_…`) for a team. It alone decides who may see a row, and it comes only from the session
(`requireWorkspace()`). `userId` is *who made it*, and is never used for access.

**Principle:** one source of truth for each fact, and the database itself enforces every rule it can
(foreign keys, CHECKs, unique and partial indexes). Code bugs then show up as refused writes, not as wrong data.

## 1 · What the app remembers

| Thing | Lives in | Notes |
|---|---|---|
| Who the user is (email, name, avatar) | **Clerk** | We keep only the Clerk id, for foreign keys. |
| Teams, members, invitations | **Clerk** Organizations | We keep only the organization id, as `workspaceId`. No table: it would hold nothing but that id. |
| Who sent a prompt (name or email) | **Clerk** | Read each time a team chat opens, from `Message.userId`. Never stored. |
| Their plan (Free, Pro, Team) | **Clerk Billing** | Never copied. Team is paid for by the organization, Pro by the person. `planOf()` in `lib/entitlements.ts` asks Clerk's `has()` for the open workspace on every request, always as `org:team` or `user:pro`, and `lib/plans.ts` turns the plan into limits and features (plan 11). A team without a subscription is `unpaid`, with a limit of 0. `npm run check:billing` keeps Clerk and `lib/plans.ts` in step. |
| Chats | Postgres `Chat` | Title, workspace, author, selected image. |
| What the user asked | Postgres `Message` | One row per prompt or paid pill. |
| Images | Pixels in **Cloudinary**, one row each in `Asset` | Ids and sizes, never URLs. |
| Paid AI work | Postgres `Generation` | The queue *and* the ledger. |
| Monthly usage | Postgres `UsageMonth` | A counter, audited against the ledger. |

**Derived, never stored** (*derive cheap, store expensive*): the 1:1 / 4:5 / headline versions and download links
(signed URLs built per request), the assistant's reply ("Generating 2 ads · about 30 s", from its jobs' statuses),
the number of variations (count of the message's jobs, not counting retries), the sidebar thumbnail (the chat's first upload), version labels
("Edit of ad 1", from `parentId`), and which month a limit applied (the limit isn't stored at all).

## 2 · Diagram

```mermaid
erDiagram
  User ||--o{ Chat : "started (also Message, Asset, Generation)"
  Chat ||--o{ Message : contains
  Chat ||--o{ Asset : contains
  Chat ||--o{ Generation : contains
  Chat |o--o| Asset : "selectedAssetId (same chat)"
  Message ||--o{ Generation : "asks for (null for fill / upscale)"
  Message |o--o| Asset : "photoAssetId, sourceAssetId (same chat)"
  Generation }o--|| Asset : "sourceAssetId (same chat)"
  Generation ||--o| Asset : "makes (Asset.generationId)"
  Asset |o--o{ Asset : "parentId (edit tree)"
  UsageMonth ||--o{ Generation : "charged to (usageMonth)"

  User {
    text id PK "Clerk user id"
    timestamptz createdAt
    timestamptz deletedAt "tombstone, nullable"
  }
  Chat {
    uuid id PK
    text workspaceId "user id or org_ id"
    text userId FK "author"
    text title
    uuid selectedAssetId FK "nullable"
    timestamptz createdAt
    timestamptz updatedAt
    timestamptz deletedAt "being deleted, nullable"
  }
  Message {
    uuid id PK
    uuid chatId FK
    text workspaceId "user id or org_ id"
    text userId FK "author"
    MessageAction action
    text text "nullable, <= 500"
    uuid photoAssetId FK "nullable"
    uuid sourceAssetId FK "nullable"
    text idempotencyKey "unique per workspace"
    timestamptz createdAt
  }
  Asset {
    uuid id PK
    uuid chatId FK
    text workspaceId "user id or org_ id"
    text userId FK "author"
    AssetKind kind
    uuid parentId FK "nullable"
    uuid generationId FK "unique, nullable"
    text publicId UK
    text cloudinaryAssetId UK
    int width
    int height
    int bytes
    text format
    text headline "nullable, <= 80"
    timestamptz createdAt
  }
  Generation {
    uuid id PK "also generations/<id>"
    uuid chatId FK
    text workspaceId "user id or org_ id"
    text userId FK "author"
    uuid messageId FK "nullable"
    GenerationAction action
    uuid sourceAssetId FK
    GenerationStatus status
    int cost ">= 0"
    date usageMonth FK
    text idempotencyKey "unique per workspace"
    text providerTaskId "unique, nullable"
    text prompt "nullable, 1-4000 (plan 08)"
    text direction "nullable, key-v1 (plan 08)"
    text error "nullable, <= 300"
    timestamptz createdAt
    timestamptz startedAt
    timestamptz finishedAt
  }
  UsageMonth {
    text workspaceId PK
    date month PK "first day, UTC"
    int used ">= 0"
    int deletedCost "0 to used"
  }
```

**Composite "same chat" foreign keys.** Every table under a chat carries `workspaceId` and `chatId`, and its foreign
keys include both, so the database refuses a row that mixes workspaces or chats:

- `Message`, `Asset`, `Generation`: `(chatId, workspaceId) → Chat(id, workspaceId)`; needs `UNIQUE (id, workspaceId)` on Chat.
- `Chat(selectedAssetId, id) → Asset(id, chatId)`
- `Message(photoAssetId, chatId)` and `Message(sourceAssetId, chatId) → Asset(id, chatId)`
- `Generation(sourceAssetId, chatId) → Asset(id, chatId)`; needs `UNIQUE (id, chatId)` on Asset.
- `Generation(workspaceId, usageMonth) → UsageMonth(workspaceId, month)`
- `userId → User(id)` on `Chat`, `Message`, `Asset` and `Generation`, with `ON DELETE RESTRICT`, so deleting a person can't delete a chat their team still uses.

**Personal is your own.** `Chat`, `Message`, `Asset` and `Generation` each have the CHECK `<Table>_personal_is_own`:
`left("workspaceId", 4) = 'org_' OR "workspaceId" = "userId"`. One person's work can't be written into another's personal account.

Postgres skips a composite foreign key when any of its columns is null (`MATCH SIMPLE`), which is what the nullable
ones need. Prisma 8 expresses every one of these in the contract (plan 04), so they live in the planned migration.

## 3 · Tables

All ids are uuid v7 (time-ordered, so new rows sit together in the index), generated by the client, except `User.id`.

Enums are Prisma 8 enums: `text` columns with a generated CHECK on their values (`Generation_status_check`), because
Prisma 8 can't type a column with a native Postgres enum (plan 04). Predicates compare text: `status IN ('queued', 'running')`.

### User

| Column | Type | Rule |
|---|---|---|
| `id` | text PK | The Clerk user id. |
| `createdAt` | timestamptz | `now()` |
| `deletedAt` | timestamptz, nullable | Set when they press Delete account (§6), and kept afterwards as a tombstone. |

- Upserted inside the first write that needs it (creating the first chat). No webhook is needed to create it.
- Never holds email, name or plan.
- Every write refuses a user whose `deletedAt` is set.

### Chat

| Column | Type | Rule |
|---|---|---|
| `id` | uuid PK | In the URL `/chat/[chatId]`. Not a secret: ownership checks protect it. |
| `workspaceId` | text | Whose chat it is. |
| `userId` | → User | Who started it. |
| `title` | text | The first prompt, trimmed to about 60 characters at a word boundary. Set once. CHECK `char_length(title) BETWEEN 1 AND 80`. |
| `selectedAssetId` | → Asset (same chat), nullable | Presentation data, changes in place (invariant 6). |
| `createdAt`, `updatedAt` | timestamptz | `updatedAt` is bumped in the same transaction as every new message. |

- Created in the same transaction as the first message, never by just opening `/`.
- Index `(workspaceId, updatedAt DESC)`: the sidebar.
- `deletedAt` (timestamptz, nullable) means it is being deleted (§6). It reads as not found everywhere, except in the chat list, which offers to try again. The row is gone once the delete finishes.
- No rename in v1.

### Message (one user prompt or paid pill)

| Column | Type | Rule |
|---|---|---|
| `id` | uuid PK | |
| `chatId`, `workspaceId` | → Chat(id, workspaceId) | |
| `userId` | → User | Who sent it. |
| `action` | enum `MessageAction`: `generate`, `edit`, `background`, `remove` | Each paid pill is a message too. |
| `text` | text, nullable | CHECK `text IS NULL OR char_length(text) BETWEEN 1 AND 500`; CHECK `action NOT IN ('generate','edit') OR text IS NOT NULL`. |
| `photoAssetId` | → Asset (same chat), nullable | The product photo sent with this prompt. |
| `sourceAssetId` | → Asset (same chat), nullable | The ad this one edits. CHECK `(action = 'generate') = (sourceAssetId IS NULL)`. |
| `idempotencyKey` | text | A uuid the browser makes per press of Send. `UNIQUE (workspaceId, idempotencyKey)`. |
| `createdAt` | timestamptz | |

- Only the user's turns are stored. The assistant's reply is derived from this message's Generation rows. If a language model arrives later, a `role` column is a small migration.
- Index `(chatId, createdAt)`: a chat's messages, oldest first.

### Asset (one image in Cloudinary)

| Column | Type | Rule |
|---|---|---|
| `id` | uuid PK | |
| `userId` | → User | Who uploaded it, or asked for the job that made it. |
| `chatId`, `workspaceId` | → Chat(id, workspaceId) | Photos belong to the chat they were sent in. There's no library across chats (no gallery in v1). |
| `kind` | enum `AssetKind`: `upload`, `result` | |
| `parentId` | → Asset, nullable | The image this one was made from. |
| `generationId` | → Generation, unique, nullable | The job that made it. |
| `publicId` | text, unique | Results: `generations/<generationId>` (invariant 8). Photos: `users/<userId>/uploads/<uploadId>`, or `teams/<orgId>/uploads/<uploadId>` in a team. |
| `cloudinaryAssetId` | text, unique | Cloudinary's `asset_id`; Image Generation references photos by it. |
| `width`, `height`, `bytes` | int | From Cloudinary's confirmed response. CHECK all `> 0`. |
| `format` | text | CHECK `kind = 'result' OR (format IN ('jpg','png','webp') AND bytes <= 10485760)`. |
| `headline` | text, nullable | CHECK `kind = 'result' OR headline IS NULL`; `char_length(headline) <= 80`. Changes in place. Drawn under the photo in every format, as a signed Cloudinary text layer, never stored as pixels (plan 09). A new version copies its source's when it finishes. A fill's is always NULL: it shows its ad's. |
| `createdAt` | timestamptz | |

- CHECK `(kind = 'upload') = (parentId IS NULL)` and `(kind = 'upload') = (generationId IS NULL)`.
- **Pixels are immutable** (invariant 6): no code updates `publicId`, `cloudinaryAssetId` or the size columns. An edit is a new row whose `parentId` is the edited image.
- **No URLs stored.** Every image is `authenticated` with strict transformations, so the server signs URLs when it renders a page (a local hash, cheap). A stored signed URL would be a long-lived credential.
- `UNIQUE (id, chatId)` exists for the "same chat" foreign keys.
- Fill and upscale results are child Assets of the ad they extend (`parentId` = the ad). They are that ad's 16:9 and HD renditions, not new ads in the conversation.

### Generation (one paid AI job → at most one image)

| Column | Type | Rule |
|---|---|---|
| `id` | uuid PK | Also the Cloudinary public id `generations/<id>`. |
| `chatId`, `workspaceId` | → Chat(id, workspaceId) | |
| `userId` | → User | Who asked for it. A retry's is whoever pressed Retry. |
| `messageId` | → Message, nullable | CHECK `(action IN ('fill','upscale')) = (messageId IS NULL)`. |
| `action` | enum `GenerationAction`: `generate`, `edit`, `background`, `remove`, `fill`, `upscale` | |
| `sourceAssetId` | → Asset (same chat) | The image it works from. Always required. |
| `status` | enum `GenerationStatus`: `queued`, `running`, `succeeded`, `failed` | Forward only, by compare-and-set (invariant 4). |
| `cost` | int | CHECK `cost >= 0`. What was charged, so a refund returns exactly that. Teams are charged from plan 10 on and personal accounts from plan 11 on. December 2026 was corrected once for each, so every month can be audited. |
| `usageMonth` | date | The month the charge went to. A refund goes back to this month. |
| `idempotencyKey` | text | `<message key>:<n>` for message jobs; `<failed job id>:retry` for a retry, so a failed job has at most one (plan 06); `<asset id>:fill` for a 16:9 fill, made by the server, and `<failed id>:retry` after a failure, so a retry can find an image the failed one left (plan 09). `UNIQUE (workspaceId, idempotencyKey)`. |
| `providerTaskId` | text, unique, nullable | Cloudinary's async task id. |
| `prompt` | text, nullable | The exact text sent to the image model, written in the transaction that queues the job and sent unchanged (plan 08). CHECK `char_length(prompt) BETWEEN 1 AND 4000`. NULL only for jobs made before plan 08. Never updated. For Edit it is the full `image_to_image` prompt; for Background and Remove it is the effect string put in the signed URL, e.g. `gen_remove:prompt_(the cup;the spoon);multiple_true;remove-shadow_true` or `gen_background_replace:prompt_a beach;seed_48213`. The seed gives the same words a new scene each time, and a retry keeps it, so it asks for the same stored result (plan 07). For a 16:9 fill it is the whole transformation, `b_gen_fill,c_pad,g_center,w_1920,h_1080` (plan 09). |
| `direction` | text, nullable | The creative direction's key, e.g. `studio-v1` (`lib/actions/ad-direction.ts`); the headline plan reads its clear space (top or left) from it. CHECK `direction ~ '^[a-z]+(-[a-z]+)*-v[0-9]+$'`; CHECK `direction IS NULL OR prompt IS NOT NULL`. Keys are versioned and never reused. An edit (Edit, Background, Remove) copies its source ad's direction, so every version keeps its ad's headline space (plan 07). |
| `error` | text, nullable | Short reason. CHECK `(status = 'failed') = (error IS NOT NULL)`; `char_length(error) <= 300`. Details go to the server log, not here. |
| `createdAt`, `startedAt`, `finishedAt` | timestamptz | CHECK `(status IN ('succeeded','failed')) = (finishedAt IS NOT NULL)`; CHECK `status <> 'queued' OR startedAt IS NULL`. |

Indexes:

- `(messageId)`: the per-message poll every 2 s.
- Partial `(createdAt) WHERE status IN ('queued', 'running')`: the sweeper reads only live jobs.
- **Partial unique** `(sourceAssetId, action) WHERE action IN ('fill', 'upscale') AND status IN ('queued', 'running', 'succeeded')`. One live or finished fill or upscale per image (invariant 7). A failed one drops out of the index, so it can be tried again.

A succeeded job always has its result Asset. Both are written in the same transaction, because a CHECK can't look across tables.

### UsageMonth (the counter)

| Column | Type | Rule |
|---|---|---|
| `workspaceId` | text | PK with `month`. A team has its own counter, separate from its members' personal ones. No foreign key, because a team has no row. |
| `month` | date | First day of the UTC calendar month. CHECK `month = date_trunc('month', month)::date`. |
| `used` | int | CHECK `used >= 0`. |
| `deletedCost` | int, default 0 | The part of `used` whose jobs went with a deleted chat. CHECK `deletedCost >= 0 AND deletedCost <= used`. |

- **The limit isn't stored.** Each charge passes the limit from `lib/entitlements.ts`, so Clerk stays the only place plans live. An upgrade counts on the next click. A downgrade with `used` above the new limit only blocks further charges.
- **The charge (plans 10 and 11, on every plan)** is `charge()` in `lib/data/usage.ts`: one conditional UPDATE through `db.raw.sql`. Generate and Edit charge right after their Message (whose key stops a repeat first) and before the jobs; Retry and the 16:9 fill charge after their Generation insert (so a unique violation, `sqlState` 23505, rolls the charge back). The refund reads only the job's row, never the plan open now. `npm run check:jobs -- credits` proves the edge, repeats, five-at-once races and refunds on Free, Pro, Team and an unpaid team.
- **Invariant checked by `npm run audit:credits`:** for every row, `used = deletedCost + SUM(cost)` over that workspace's Generations with this `usageMonth` and `status <> 'failed'`.

## 4 · How the rules hold: the main flows

`[tx]` is a transaction and `[net]` is a network call. They never overlap (invariant 5).

**Send a prompt** (new chat or follow-up)

1. `[net]` The browser uploads the photo to Cloudinary with params the server chose and signed.
2. `[net]` The server confirms the file with the Admin API (format, bytes, `asset_id`) and validates the result with zod.
   A new chat also sends the workspace its page was drawn for. The server compares it with the session's and refuses if
   they differ, because the session cookie is shared by every tab. It is never used for access (teams, plan 08).
3. `[tx]` Upsert User and lock it (refuse if `deletedAt`) → create Chat if new (title from the prompt), or lock the open one (refuse if `deletedAt`) → create the upload Asset → create the Message with its key → create N queued Generations (`cost` 1, `usageMonth` = this UTC month, keys `<key>:<n>`, each with its `direction` and full `prompt`, plan 08) → `INSERT … ON CONFLICT DO NOTHING` the UsageMonth row → the conditional charge:
   ```sql
   UPDATE "UsageMonth" SET used = used + $n
   WHERE "workspaceId" = $workspace AND month = $month AND used + $n <= $limit
   ```
   0 rows means over the limit: roll back everything and say so. Bump `Chat.updatedAt`.
4. A repeat (double click, retry, refresh) hits a unique violation (`sqlState` 23505) on `Message (workspaceId, idempotencyKey)`. Roll back, find the message **by workspaceId and key**, and return it. Nothing is charged. Scoping the key by workspace means it can never return another workspace's message, and two teammates retrying one failed ad make one job.

**Run a job** (in `after()`, once step 3 has committed)

1. `[tx]` `updateMany` queued → running, set `startedAt`. 0 rows: someone else has it, so stop.
2. `[net]` Start Cloudinary `image_to_image` at `generations/<id>`. This call is never re-sent (a repeat bills again).
3. `[tx]` Save `providerTaskId`.
4. `[net]` Check every 2 s until the 90 s deadline, rename the result to `authenticated`, and read its size.
5. `[tx]` `updateMany` running → succeeded, set `finishedAt` → create the result Asset (`parentId` = source, `generationId`) → auto-select by compare-and-set: `UPDATE Chat SET selectedAssetId = new WHERE id = $chat AND (selectedAssetId = $source OR selectedAssetId IS NULL)`. If the user picked another ad meanwhile, their choice wins.

**Retry** (plan 06): `[tx]` a failed job is final, so Retry creates a new Generation on the same message with the key
`<failed id>:retry`. The chat shows the newest attempt in the first one's place. When it runs, it first looks for an image
or a running task from the earlier attempts and uses that, because it is already paid for. Only then does it start a new one.

**Edit, Background, Remove** (plan 07): `[tx]` the source must be a `result` in the same chat and workspace. Create the
Message with `sourceAssetId`, one queued Generation with key `<key>:1`, and set `Chat.selectedAssetId` to the source. Edit runs like
an ad, with the source and the chat's product photo as its two images. Background and Remove `[net]` ask for a signed effect URL
until it is ready, then `[net]` upload the result to `generations/<id>` as `authenticated`. The URL names one stored result, so asking again is safe.

**Recover** (plan 06): the poll settles a job that is still live 120 s after it started, or was queued. Its image exists:
complete it. No image, or never started: fail it. Until the sweeper exists, this runs only while someone in the workspace has the chat open.

**A new prompt** sets `Chat.selectedAssetId` to null, so the auto-select above picks the first new ad to finish.

**Fail and refund:** `[tx]` `updateMany` (queued or running) → failed with `error` and `finishedAt`. If it changed 1 row, `UPDATE UsageMonth SET used = used - cost WHERE workspaceId = $workspace AND month = usageMonth`, in the same transaction. A job that fails after midnight refunds the month it was charged.

**16:9 fill or HD upscale:** `[tx]` create a Generation (`messageId` null, key `<asset id>:fill`) and charge 1. A unique violation (23505) on the key or the partial unique index means one already exists: start nothing and charge nothing. The poll is `GET /api/fills/[jobId]`. The result becomes a child Asset of the ad. It is never the selected image, and it can't be edited, extended or given a headline (`findAd()`, plan 09). Its status shows in the preview, not as a chat line.

**Free actions:** a headline is `UPDATE Asset SET headline … WHERE id AND workspaceId AND kind = 'result'`. Selecting an ad is `UPDATE Chat SET selectedAssetId …`, and the composite foreign key refuses an image from another chat. Crops and downloads are signed URLs. None of these touch credits.

**Reads:** sidebar `Chat WHERE workspaceId ORDER BY updatedAt DESC`; a chat by `id AND workspaceId` (otherwise not found, also when it belongs to a team you're in but don't have open); usage from this month's UsageMonth row (0 if missing); the poll reads `Generation WHERE messageId AND workspaceId`. Free and unpaid teams list and open chats active in the last `FREE_HISTORY_DAYS` (30); `full_history` lifts the filter (plan 11). An older chat shows a notice, not a 404, and every write to it is refused (`chatIsOpen()`). Nothing is deleted by age.

## 5 · Versions

Edits form a **tree**, recorded only by `Asset.parentId`. Two edits of the same ad are siblings, so a stored "v2"
would be ambiguous. Labels like "Edit of ad 1" come from the parent, one hop away. A whole lineage is a recursive
query (rare). Cloudinary files are never overwritten (`overwrite: false`), so "version" never means Cloudinary's version number.

## 6 · Deleting

**Mark, purge, forget** (plan 12). Mark it in a transaction, so nothing new can start. Delete the files with calls that are
safe to repeat. Then delete the rows, because they are the only list of which files there are. A crash after any step leaves
a state the next press finishes. `npm run check:delete` stops after every step and proves it with throwaway Clerk users.

**Locks.** Every transaction that queues a job locks the `User` row (`FOR SHARE`), then the `Chat` row (`FOR NO KEY UPDATE`),
always in that order. A delete updates the same rows. So either the send is refused, or the delete sees its job and stops.

**A chat** (`lib/data/delete-chat.ts`), by its author or a team admin (`mayDelete()`):

1. `[net]` Settle its stale jobs. `[tx]` Set `Chat.deletedAt`, and roll back if one of its jobs is live.
2. `[net]` Delete its photos and `generations/<id>` for every job, failed ones too, as both `authenticated` and `upload`
   (a result whose rename failed is still `upload`).
3. `[tx]` Add its jobs' costs to `UsageMonth.deletedCost`, then delete the Chat, which cascades. Nothing is refunded.

**An account** (the button on `/profile`, `lib/account/delete.ts`). The Clerk user goes last, so after a failure they are still
signed in and can press Delete again:

1. `settle` `[net]` Settle their stale jobs.
2. `mark` `[tx]` Set `User.deletedAt`, and roll back if one of their jobs is live. Every write by them is refused from here,
   and `claim()` refuses to start their jobs.
3. `pro` `[net]` End their Pro subscription now. No refund.
4. `teams` For each team. Only member: end its plan, delete its files and rows, then the Clerk team. Only admin: stop the plan's
   renewal, then make the longest-standing member an admin, in that order, so a crash between them is repeated whole. Otherwise nothing.
5. `files` `[net]` Delete the prefix `users/<id>/uploads/` (also photos never sent) and every personal `generations/<id>`.
6. `rows` `[tx]` Delete their Chats and UsageMonths, by `workspaceId` and never by `userId`, which would also match team rows.
7. `clerk` `[net]` Delete the Clerk user. A 404 counts as done.

What they made in a team that has other members stays, so their `User` row stays too, with only its id and `deletedAt`. It also
refuses a session token that still works for up to a minute after the Clerk user is gone.

Clerk's own delete section must be off in Clerk's dashboard, because it skips all of this. Deletions made in the dashboard itself are
not caught (a webhook follow-up).

Foreign keys between rows of the same chat use `NO ACTION`, which Postgres checks at the end of the statement, so one
cascading delete removes everything. Assets are never deleted one by one.

## 7 · Decisions and trade-offs

| Decision | Rejected | Why |
|---|---|---|
| Message holds prompts only | user + assistant rows | No language model: the reply is derived, so it can't drift. |
| One Asset table with `kind` | ProductPhoto + Ad tables | Any image can be an edit's source; one `parentId` foreign key covers both kinds. |
| Chat created with the first prompt | on opening `/` | No empty chats. |
| Title from the first prompt | "Untitled" + rename | No rename UI in v1. |
| `workspaceId` on every row + composite foreign keys | owner reached through Chat | Ownership filters are one column, and the database refuses mismatches. |
| `workspaceId` is a bare Clerk id (teams, plan 08) | a `Workspace` table | The table would hold only that id, and Clerk owns teams. |
| The session decides the workspace (teams, plan 08) | a team slug in the URL | One place to check. The cost: a teammate's link isn't found until you open that team. |
| Every paid pill is a Message | typed prompts only | History shows every paid step, and status text has a place to hang. |
| Photos belong to their chat | a user-wide library | No gallery in v1; "same chat" keys stay strict. |
| Store ids, sign URLs on read | stored URLs | A signed URL is a credential, and formats are derived. |
| Fill and upscale hang off the ad | a chat Message | They are renditions of the ad, not new ads. |
| Task id + short error | raw provider JSON | Keep only validated data in the ledger. |
| Versions as a `parentId` tree | version number or a version table | Branches make numbers ambiguous. |
| Auto-select by compare-and-set | always or never | A slow job never overrides the user's later pick. |
| Monthly counter row | SUM of the ledger under a lock | One-row conditional update; drift caught by the audit. |
| Limit passed in at charge time | stored on the row | Clerk owns plans. |
| Key on Message, derived per job | key on Generation only | A repeat fails before anything is written twice. |
| Refund to the charged month | refund to the current month | Months always balance. |
| Our own Delete button, purge first (plan 12) | `user.deleted` webhook | A failure leaves the user signed in to finish it; no public route or secret. Dashboard deletions wait for a webhook. |
| Tombstone, then purge | delete now, files best effort | No orphaned paid files after a crash or a running job. |
| `deletedCost` when a chat is deleted (plan 12) | keep the job rows, or refund them | `used` still balances, and deleting can't win generations back. |
| Purge inside the request (plan 12) | a background job | There is no queue to run it. The cost is a wait of a few seconds. |

## 8 · Open questions

- **Orphaned uploads:** a photo uploaded but never sent has no Asset row. The path is decided and built (plan 05): `users/<userId>/uploads/<uploadId>` (or `teams/<orgId>/…`), private. Still open: the sweeper deletes ones older than 24 h that have no row.
- **Late files:** an image that finishes after its job timed out, or a photo sent to Cloudinary with a signature made just before a delete, can arrive after the purge. It has no row. The sweeper should remove it.
- **Teams, what's left (teams, plan 08):** a team is cleaned up only when its last member deletes their account (§6). Deleting just a team stays off in Clerk until something cleans that up too.
- **Webhook endpoint:** `proxy.ts` must allow it without a session, it must be verified by signature, and local testing needs Clerk CLI forwarding. It's the one route handler that can't start with `requireWorkspace()`, so `check:auth` needs an explicit, documented exception.