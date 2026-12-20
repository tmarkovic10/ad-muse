# 04 · Database (Prisma 8 and Postgres)

Status: done

**Request:** Create a database we planned using the Prisma skills, exactly as written in our data model document, in one first migration. Then move the sample chats into it as development data for my account and read them from the database instead of the sample file, so each user only ever sees their own. If anything we plan doesn't fit Prisma, ask me before changing it.

## Goal

The six tables from `docs/data-model.md` (User, Chat, Message, Asset, Generation, UsageMonth) exist in the Prisma Postgres database, created by one committed migration named `init`, with every foreign key, CHECK, unique and partial index the document lists. The studio's sidebar, chat page and usage pill read from that database through `lib/data/`. The five sample chats are seeded as your development data, under your Clerk user id. Every signed-in user sees only their own chats. A new user sees an empty sidebar, and another user's chat id shows the not-found page.

## Out of scope

- Writing chats from the studio. Send still answers "not connected" (generation is the provider plan), so no `User` upsert on first write yet.
- Cloudinary, uploads, signed URLs and image generation. Seeded images point at the files in `public/samples`.
- Clerk Billing and `lib/entitlements.ts`. Every user reads as Free (10 generations, 2 variations).
- Jobs, the sweeper, `check:credits`, `audit:credits` and the account delete flow.
- Teams (`Workspace`). See Decisions.

## Decisions

- **No Workspace table** (your choice). `docs/data-model.md` opens with a "Plan 19 (teams)" note that puts a `Workspace` above every row, but no plan 19 exists, and the diagram and table specs have no Workspace. The migration builds the diagram and tables as specified, owned by `userId`. The plan 19 text moves to an open question in §8 of the doc. Adding teams later is an expand → backfill → contract migration, as the note itself describes.
- **Enums are Prisma enums: `text` columns with a generated CHECK** (your choice). Prisma 8 (rc.29) can declare a `native_enum` but can't type a column with one (`PSL_UNSUPPORTED_FIELD_TYPE`). `@@type("pg/text@1")` enums store the same values, and the planner adds `CHECK ("status" IN ('queued', …))`. The doc's partial-index predicates are written `status IN ('queued', 'running')` instead of `= ANY (ARRAY['queued'::"GenerationStatus", …])`.
- **Seeded images use `samples/…` public ids** (your choice). Each seeded Asset has `publicId` `samples/<file>/<assetId>` and `cloudinaryAssetId` `sample-<assetId>` (both unique), with the real width, height and byte size of the PNG. `lib/data/images.ts` turns a `samples/` public id into `/samples/<file>.png`. It is the one place the Cloudinary plan replaces with signed URLs. No URL is stored (data model §3).
- **camelCase columns are quoted inside `@@check`** (found at build time). The expression is raw SQL, so an unquoted `parentId` folds to `parentid` and the migration fails. `"parentId"` is written instead.
- **Dependencies, pinned exactly** (your approval): `@prisma/orm-postgres`, `@prisma/orm-framework`, `@prisma/orm-family-sql`, `@prisma/orm-target-postgres` and `@prisma/orm-toolchain` at `8.0.0-rc.29`, which is the version the installed `prisma@8.0.0-rc.45` CLI ships and the skill describes. Also `dotenv` (`prisma.config.ts` loads `.env`) and `tsx` (dev, runs the seed and check scripts). Their exact versions are written in at install.
- **Capabilities `+postgres17`.** The database is Prisma Postgres on PostgreSQL 17.2 (read with `select version()`), and it holds no tables yet.
- **Ids are `Uuid` columns generated as uuid v7 by the client** (`@onCreate(uuid(7))`). PostgreSQL 17 has no `uuidv7()` default, and every insert goes through the ORM.
- **Layout follows AGENTS.md, not the skill's `src/prisma/`**: `prisma/contract.prisma`, `prisma/contract.json`, `prisma/contract.d.ts`, `prisma/db.ts`, `migrations/app/…`. The emitted contract files are committed, so `next build` needs no emit step.
- **`onDelete` is written on every relation.** Prisma 8 defaults to `Restrict`, which Postgres checks at once and which would block a cascading delete. User → Chat and UsageMonth cascade, Chat → Message, Asset and Generation cascade, and every "same chat" key, `parentId`, `generationId`, `messageId` and the UsageMonth key are `NoAction`, checked at the end of the statement (data model §6).
- **Prisma adds an index for every foreign key** (`Asset(parentId)`, `Chat(userId)`, `Generation(userId, usageMonth)` and so on) on top of the indexes the doc lists. They are kept: cheap, and they make the cascading delete fast.
- **The assistant reply is derived, as the data model says.** Only user prompts are stored. A Message with jobs renders a reply line whose text comes from its jobs' statuses ("Here is an ad concept.", "Making 2 versions now.", "You're in line. I'll start in a moment.", "That didn't work. Your credits were refunded."). The sample's free-text assistant turns ("Prefer any specific style or mood?") don't come across.
- **A sample "generation" of N variations becomes N `Generation` rows** on one Message, one image each (data model §3).
- **The skincare chat gets its ad as a stand-in upload.** A result needs a parent upload (`Asset_parent_matches_kind`) and a generate job needs a source photo, and there is no skincare product shot. The seed marks it as a stand-in.
- **The sidebar thumbnail is the chat's first upload** (data model §1). Today the sidebar shows the latest ad, so the thumbnails change to the product shots.
- **Alt text is derived**, because Asset stores none: "Product photo for `title`" and "Ad N for `title`".
- **Usage reads this UTC month's `UsageMonth.used`** (0 if no row) against the Free limits in a new `lib/plans.ts`. The header shows 10 minus used, so it reads 9 for the seed (one December generation).
- **The seed is for one Clerk user id**: `npx tsx prisma/seed.ts <clerkUserId>`. It finds your id with the Clerk MCP (dev instance) at build time and refuses to run if that user already has chats, so it never duplicates or deletes. It also seeds one chat for `user_other`, which proves that another user's chat is not found.
- **Not-found ids.** `getChat` checks the id with zod (`z.uuid()`) first. A non-uuid like `/chat/perfume-campaign` is not found, not a database error.
- **The dev-only "everyone reads as the sample owner" mapping and the `sample-broken` error chat are removed.** `error.tsx` stays and still covers real failures.

## Context

- Skill `prisma-8` (rc.29): `references/quickstart.md`, `contract.md`, `migrations.md`, `migration-model.md`, `runtime.md`, `build.md` (no Next.js plugin, so emit is manual), `queries-postgres.md` (ORM reads, `include`, writes, transactions, `db.raw.sql`).
- Probe (scratchpad, nothing installed): the full contract below emits with no warnings, and `migration plan --name init` writes one baseline migration of 229 DDL lines: 6 tables, 25 CHECKs (21 written + 4 enum), 10 composite and single foreign keys with the actions above, 2 partial indexes, and `("userId", "updatedAt" DESC)`.
- `docs/data-model.md` (the agreed model), `AGENTS.md`, plans 02 (`lib/data` seam) and 03 (`requireUserId()`).
- Code: `lib/data/studio.ts`, `lib/data/sample.ts`, `lib/data/sample-photos.ts`, `lib/data/types.ts`, `app/(studio)/layout.tsx`, `app/(studio)/chat/[chatId]/page.tsx`, `app/(studio)/actions.ts`, `lib/auth.ts`.

## Design

- **Principle:** the database enforces every rule it can (ownership through composite foreign keys, CHECKs, unique and partial indexes), so a bug shows up as a refused write, and every read filters by the caller's `userId`.
- **Data:** one migration, `migrations/app/<ts>_init`, from the empty database to this contract (`prisma/contract.prisma`):

```prisma
// use prisma-8
// The AdMuse data model. The agreed design is docs/data-model.md: change it only with the user, and with a migration.
// After any edit: npx prisma contract emit, then npx prisma migration plan --name <what>.

capabilities {
  +postgres17
  +postgresDriver
}

enum MessageAction {
  @@type("pg/text@1")
  generate   = "generate"
  edit       = "edit"
  background = "background"
  remove     = "remove"
}

enum AssetKind {
  @@type("pg/text@1")
  upload = "upload"
  result = "result"
}

enum GenerationAction {
  @@type("pg/text@1")
  generate   = "generate"
  edit       = "edit"
  background = "background"
  remove     = "remove"
  fill       = "fill"
  upscale    = "upscale"
}

enum GenerationStatus {
  @@type("pg/text@1")
  queued    = "queued"
  running   = "running"
  succeeded = "succeeded"
  failed    = "failed"
}

/// Only the Clerk user id, for foreign keys. Never email, name or plan.
model User {
  id          String       @id
  createdAt   DateTime     @default(now())
  deletedAt   DateTime?
  chats       Chat[]
  usageMonths UsageMonth[]
}

model Chat {
  id              Uuid         @id @onCreate(uuid(7))
  userId          String
  user            User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  title           String
  selectedAssetId Uuid?
  selectedAsset   Asset?       @relation("ChatSelected", fields: [selectedAssetId, id], references: [id, chatId], onDelete: NoAction)
  createdAt       DateTime     @default(now())
  updatedAt       DateTime     @default(now())
  messages        Message[]
  assets          Asset[]      @relation("ChatAssets")
  generations     Generation[]

  @@unique([id, userId])
  @@index([userId, sort(updatedAt, Desc)])
  @@check(expression: sql`char_length(title) BETWEEN 1 AND 80`, name: "Chat_title_length")
}

model Message {
  id             Uuid          @id @onCreate(uuid(7))
  chatId         Uuid
  userId         String
  chat           Chat          @relation(fields: [chatId, userId], references: [id, userId], onDelete: Cascade)
  action         MessageAction
  text           String?
  photoAssetId   Uuid?
  photoAsset     Asset?        @relation("MessagePhoto", fields: [photoAssetId, chatId], references: [id, chatId], onDelete: NoAction)
  sourceAssetId  Uuid?
  sourceAsset    Asset?        @relation("MessageSource", fields: [sourceAssetId, chatId], references: [id, chatId], onDelete: NoAction)
  idempotencyKey String
  createdAt      DateTime      @default(now())
  generations    Generation[]

  @@unique([userId, idempotencyKey])
  @@index([chatId, createdAt])
  @@check(expression: sql`text IS NULL OR char_length(text) BETWEEN 1 AND 500`, name: "Message_text_length")
  @@check(expression: sql`action NOT IN ('generate', 'edit') OR text IS NOT NULL`, name: "Message_text_required")
  @@check(expression: sql`(action = 'generate') = ("sourceAssetId" IS NULL)`, name: "Message_source_matches_action")
}

model Asset {
  id                Uuid        @id @onCreate(uuid(7))
  chatId            Uuid
  userId            String
  chat              Chat        @relation("ChatAssets", fields: [chatId, userId], references: [id, userId], onDelete: Cascade)
  kind              AssetKind
  parentId          Uuid?
  parent            Asset?      @relation("AssetEdits", fields: [parentId], references: [id], onDelete: NoAction)
  children          Asset[]     @relation("AssetEdits")
  generationId      Uuid?       @unique
  generation        Generation? @relation("GenerationResult", fields: [generationId], references: [id], onDelete: NoAction)
  publicId          String      @unique
  cloudinaryAssetId String      @unique
  width             Int
  height            Int
  bytes             Int
  format            String
  headline          String?
  createdAt         DateTime    @default(now())

  @@unique([id, chatId])
  @@check(expression: sql`width > 0 AND height > 0 AND bytes > 0`, name: "Asset_size_positive")
  @@check(expression: sql`kind = 'result' OR (format IN ('jpg', 'png', 'webp') AND bytes <= 10485760)`, name: "Asset_upload_file")
  @@check(expression: sql`kind = 'result' OR headline IS NULL`, name: "Asset_headline_on_result")
  @@check(expression: sql`headline IS NULL OR char_length(headline) <= 80`, name: "Asset_headline_length")
  @@check(expression: sql`(kind = 'upload') = ("parentId" IS NULL)`, name: "Asset_parent_matches_kind")
  @@check(expression: sql`(kind = 'upload') = ("generationId" IS NULL)`, name: "Asset_generation_matches_kind")
}

model Generation {
  id             Uuid             @id @onCreate(uuid(7))
  chatId         Uuid
  userId         String
  chat           Chat             @relation(fields: [chatId, userId], references: [id, userId], onDelete: Cascade)
  messageId      Uuid?
  message        Message?         @relation(fields: [messageId], references: [id], onDelete: NoAction)
  action         GenerationAction
  sourceAssetId  Uuid
  sourceAsset    Asset            @relation("GenerationSource", fields: [sourceAssetId, chatId], references: [id, chatId], onDelete: NoAction)
  status         GenerationStatus
  cost           Int
  usageMonth     Date
  usage          UsageMonth       @relation(fields: [userId, usageMonth], references: [userId, month], onDelete: NoAction)
  idempotencyKey String
  providerTaskId String?          @unique
  prompt         String?
  direction      String?
  error          String?
  createdAt      DateTime         @default(now())
  startedAt      DateTime?
  finishedAt     DateTime?
  result         Asset?           @relation("GenerationResult")

  @@unique([userId, idempotencyKey])
  @@index([createdAt], where: sql`status IN ('queued', 'running')`, name: "Generation_live")
  @@index([sourceAssetId, action], unique: true, where: sql`action IN ('fill', 'upscale') AND status IN ('queued', 'running', 'succeeded')`, name: "Generation_one_rendition")
  @@check(expression: sql`cost >= 0`, name: "Generation_cost_nonnegative")
  @@check(expression: sql`(action IN ('fill', 'upscale')) = ("messageId" IS NULL)`, name: "Generation_message_matches_action")
  @@check(expression: sql`prompt IS NULL OR char_length(prompt) BETWEEN 1 AND 4000`, name: "Generation_prompt_length")
  @@check(expression: sql`direction IS NULL OR direction ~ '^[a-z]+(-[a-z]+)*-v[0-9]+$'`, name: "Generation_direction_key")
  @@check(expression: sql`direction IS NULL OR prompt IS NOT NULL`, name: "Generation_direction_needs_prompt")
  @@check(expression: sql`(status = 'failed') = (error IS NOT NULL)`, name: "Generation_error_iff_failed")
  @@check(expression: sql`error IS NULL OR char_length(error) <= 300`, name: "Generation_error_length")
  @@check(expression: sql`(status IN ('succeeded', 'failed')) = ("finishedAt" IS NOT NULL)`, name: "Generation_finished_iff_done")
  @@check(expression: sql`status <> 'queued' OR "startedAt" IS NULL`, name: "Generation_queued_not_started")
}

model UsageMonth {
  userId      String
  user        User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  month       Date
  used        Int          @default(0)
  generations Generation[]

  @@id([userId, month])
  @@check(expression: sql`month = date_trunc('month', month)::date`, name: "UsageMonth_first_day")
  @@check(expression: sql`used >= 0`, name: "UsageMonth_used_nonnegative")
}
```

- **Flow (signed-in user opens `/chat/<id>`):**
  1. `requireUserId()` returns the Clerk id.
  2. `getChat(userId, chatId)`: zod checks the uuid. [network call to Postgres, no transaction] One ORM read, `Chat where { id, userId }`, includes the messages (oldest first), their generations and each one's result asset, plus the chat's uploads. No row means not found.
  3. `lib/data/studio.ts` maps rows to the existing view types in `lib/data/types.ts`. Components don't change.
  - The sidebar is `Chat where { userId } orderBy updatedAt desc`, with the first upload for the thumbnail. Usage is `UsageMonth where { userId, month: <first of this UTC month> }`.
- **Seed flow:** [transaction] upsert both `User` rows → for each chat: Chat (no selection) → upload Asset → Messages → UsageMonth rows → Generations → result Assets → set `selectedAssetId`. One transaction, so a failure leaves nothing.
- **Invariants:** 1 (every read filters by `userId`, and the composite keys make a row in another user's chat impossible), 2 and 4 (seeded `used` equals the sum of non-failed costs per month, and statuses agree with `startedAt`, `finishedAt` and `error`, which the CHECKs enforce), 3 (unique `(userId, idempotencyKey)`), 6 and 8 (no URLs stored, and results are child assets). Not touched yet: 5, 7, 9 for writes, and 10.
- **Failure modes:** the migration runs in one transaction, so a failure leaves the database empty and unsigned. A failed seed rolls back. A database outage on a page read throws, and `error.tsx` shows the retry. The seed refuses a user who already has chats, so a second run changes nothing.
- **Trade-offs:** planning one `init` migration from the contract, rather than `db init` or `db update` and then a baseline, keeps the first migration reviewable and committed, which AGENTS.md requires. Composite foreign keys rather than checks in code, because the database refuses the mismatch even when code is wrong. Prisma enums (text + CHECK) rather than native types, because the ORM can't type native-enum columns in this release.

## Cost

No generations, no Cloudinary calls. Database: one Prisma Postgres instance, a few dozen rows.

## Steps

- [x] 0. Commit the pending sample-photo work that's already in the tree (`lib/data/sample*.ts`, `public/samples/`, the auth pages, the design system and `next.config.ts`) as its own commit first, so this plan's commits hold only its own changes. (check: `git status` shows only `docs/`, the Prisma skill folders and `prisma.config.ts` untracked)
- [x] 1. Install the pinned dependencies. (check: `npm ls @prisma/orm-postgres dotenv tsx` shows the exact versions and one copy of each)
- [x] 2. `prisma.config.ts` in envelope form (keeps its `skills` block, adds `import "dotenv/config"`, `ormConfig({ contract: "./prisma/contract.prisma", db: { connection: process.env["DATABASE_URL"]! } })`), `prisma/contract.prisma` as above, then `npx prisma contract emit`. (check: emit prints no warnings, and `contract.json` and `contract.d.ts` exist)
- [x] 3. `npx prisma migration plan --name init`, then read `migration show` and confirm every rule in data model §3 is in the SQL. (check: 25 CHECKs, both partial indexes with their `WHERE`, the composite foreign keys with `CASCADE` and `NO ACTION` as above)
- [x] 4. `npx prisma db migrate`. (check: `npx prisma migration status` is clean, and `npx prisma db verify` exits 0)
- [x] 5. `prisma/db.ts`: one `postgres({ contract, url })` client, kept on `globalThis` in development. Add `scripts/check-db.ts` and `npm run check:db`: inside a transaction it always rolls back, it inserts rows that break the rules and checks each is refused with the expected `sqlState`. (check: the script passes and leaves no rows)
- [x] 6. `lib/plans.ts` (Free and Pro numbers), `lib/data/images.ts`, and `lib/data/studio.ts` reading the database. Delete `lib/data/sample.ts`, whose content moves to the seed. (check: lint and typecheck)
- [x] 7. `prisma/seed.ts`. Find your Clerk user id with the Clerk MCP, then run `npx tsx prisma/seed.ts <id>`. (check: the seed prints 2 users, 6 chats, 8 messages, 8 assets (5 uploads, 3 results), 9 generations (3 succeeded, 2 running, 2 queued, 2 failed) and UsageMonth October = 6, December = 1)
- [ ] 8. Run the app and compare the studio with today's at 1440 px and 390 px. (check: same chats, states and images. Thumbnails are product shots. The usage pill reads 9)
- [x] 9. Update `docs/data-model.md` (see Files), then lint, typecheck and build.

## Files

- Create: `prisma/contract.prisma`, `prisma/contract.json`, `prisma/contract.d.ts` (emitted), `prisma/db.ts`, `prisma/seed.ts`, `migrations/app/<ts>_init/*`, `migrations/snapshots/*`, `migrations/app/refs/db.json`, `scripts/check-db.ts`, `lib/plans.ts`, `lib/data/images.ts`.
- Change: `package.json` and `package-lock.json` (dependencies, `check:db`), `prisma.config.ts`, `lib/data/studio.ts`, `.env.example` (`DATABASE_URL`), `docs/data-model.md` (the plan 19 text becomes an open question in §8, with the Teams row in §1, the Workspace section in §3 and the workspace wording in §6 removed; the enum note and `IN (…)` predicates; `--create-only` and P2002 become Prisma 8's planned migration and `sqlState` 23505; `/c/[chatId]` becomes `/chat/[chatId]`), `prompts/README.md`.
- Delete: `lib/data/sample.ts`.

## Acceptance criteria

- WHEN `npx prisma migration status` runs THE APP SHALL report one applied migration, `init`, and nothing pending.
- WHEN a signed-in user opens the studio THE APP SHALL list only chats whose `userId` is theirs, newest first.
- WHEN a user opens a chat id that is another user's, unknown or not a uuid THE APP SHALL show the same not-found page.
- WHEN a row would put one user's message, asset or job in another user's chat, or select an image from another chat THE DATABASE SHALL refuse it (23503).
- WHEN a row breaks a CHECK (title over 80, a failed job with no error, a non-first-day month) THE DATABASE SHALL refuse it (23514).
- WHEN a second live fill is inserted for the same image THE DATABASE SHALL refuse it (23505).

## Verification

- `npx prisma migration status` and `npx prisma db verify`, with output.
- `npm run check:db`, which covers composite keys (wrong user, wrong chat, selecting another chat's image), each CHECK family, the duplicate idempotency key, the partial unique fill index (and that a failed fill drops out of it), and the cascade delete of a chat. All in one transaction that rolls back. This is the check that proves the principle.
- Row counts per table after the seed, and `UsageMonth.used` equal to the sum of non-failed costs per month (the audit invariant).
- As you, in the browser: 5 chats. The `user_other` chat's uuid, a random uuid and `/chat/perfume-campaign` each show not found. As a fresh test user (Clerk MCP `create_test_session`): an empty sidebar and 10 credits.
- Screenshots at 1440 px and 390 px of `/` and each chat state (succeeded, running, queued, failed).
- `npm run lint`, `npm run typecheck`, `npm run build`.

## Risks and open questions

- **Next.js and Prisma 8 at runtime.** The skill has no Next.js notes beyond emit. The JSON import attribute (`with { type: "json" }`) under Turbopack and bundling `pg` may need `serverExternalPackages`. Found at step 5 or 6, and fixed in config only.
- **`Date` columns read as strings** (`"2026-12-01"`), so the month key is built as a string, not a `Date`.
- **Prisma 8 is a release candidate.** rc.29 is pinned with the CLI that ships it. Upgrades follow the skill's upgrade reference.

## Result

Built in steps 0 to 9 and committed per step. What differed from the plan:

- **CHECKs quote camelCase columns** (`"parentId"`). `@@check` is raw SQL, and the first planned migration would have failed on `parentid`. It was caught by reading the SQL before applying.
- **Both of your Clerk accounts were seeded** (Google `user_…Ht` and email `user_…rq`, your choice). The seed takes several ids. The Clerk MCP needed a new sign-in, so the ids came from Clerk's Backend API with the dev secret key, matched locally.
- **Peers installed with the package:** `pg` 8.23.1, `@types/pg` 8.23.1 and `temporal-polyfill` 1.0.9, which `@prisma/orm-postgres` lists as required peers. `dotenv` is 17.4.2, the major the CLI uses.
- **ESLint ignores** Prisma's generated files and the synced agent skill folders, which brought 40 lint errors that aren't our code.
- **`user_other`'s chat has an upload** (a mug photo), so its sidebar row has a thumbnail.
- **Step 8 was checked by you in the studio** (2026-12-21). I couldn't take screenshots, because the Chrome extension wasn't connected and the Clerk MCP that makes test sessions needed a new sign-in. The data functions were also checked directly for each user (see Verification).

Seeded: 3 users, 11 chats, 15 messages, 11 uploads, 6 results, 18 jobs (6 succeeded, 4 running, 4 queued, 4 failed). Each of your accounts has October used 6 and December used 1, equal to its ledger.

One-pass prompt: "Build docs/data-model.md as one Prisma 8 init migration, without the plan 19 Workspace, with Prisma text enums, quoting camelCase columns in @@check and writing onDelete on every relation. Seed the sample chats for my Clerk ids from public/samples, read lib/data from Postgres by userId, and add check:db."

## What we learned

Composite foreign keys such as `(chatId, userId) → Chat(id, userId)` let the database, not the code, refuse a row that mixes users or chats. `check:db` proves each rule by trying to break it inside a transaction that always rolls back. Read the planned SQL before applying it: a raw SQL fragment in the contract is never parsed, so only the SQL shows a mistake like an unquoted camelCase column.
