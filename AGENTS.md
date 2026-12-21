<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AdMuse

AI product ad studio. A signed in user uploads a product photo, describes the ad, gets 2 to 4 variations from Cloudinary, refines one by chatting, adds a headline, resizes it to square, 4 by 5 or 16 by 9, and downloads it. Every chat is saved. Free, Pro and Team plans have monthly generation limits.

This file is the project's memory and holds every decision that is still true. Each lasting choice is one line here with its reason, and the full trade off stays in the plan that made it. Plans in `prompts/` are history, and `prompts/README.md` indexes them.

## Brand

- Look. Cream backgrounds, ink type, and yellow only for the main action. The tokens in `app/globals.css` (`@theme`) are the source of truth (plan 01). Fonts are Space Grotesk for display, Inter for body and Space Mono for labels, as the design's labels say.
- Voice. Short, plain and confident. Never invent testimonials, logos or usage numbers.

## Commands
```bash
node -v                                # Node 24 (no .nvmrc yet), because Prisma 8 wants Node 22.18, 24.11 or 26
npm run dev                            # starts the app on localhost port 3000
npm run lint && npm run typecheck && npm run build   # typecheck is tsc --noEmit
npx prisma contract emit               # after any change to the contract
npx prisma migration plan --name <what>   # plan a migration from the contract, then commit it
npx prisma db migrate && npx prisma migration status   # apply the committed migrations, then check what is applied
npx prisma@prev studio --url "$DATABASE_URL"   # browse the data, from a folder outside the project (Prisma 8 has no Studio)
npx tsx prisma/seed.ts <clerkUserId…>  # dev sample chats for those users (refuses a user who already has chats)
npm run check:db                       # prove the database refuses cross-user and cross-workspace rows, broken CHECKs and duplicate keys (rolls back)
npm run check:uploads                  # prove Cloudinary refuses unsigned access and access from another user
npm run check:provider                 # prove Image Generation refuses bad requests (free)
npm run check:jobs                     # prove ads and edits survive races, repeats, other users and crashes (free; run "-- ads", "-- versions", "-- teams", "-- fills" and "-- credits" side by side)
npm run check:formats                  # prove headlines, crops and downloads draw right (free; "-- <folder>" saves the pictures). Not built yet: sweep and audit:credits (failure handling)
npm run check:delete                   # prove a chat or account delete can stop after any step and be finished by a repeat (free, about 100 of the 500 Cloudinary admin calls an hour the app shares; "-- chat", "-- race", "-- early", "-- late" and "-- teams")
npm run check:billing                  # prove Clerk sells the plans, prices and features in lib/plans.ts (free, read only)
```

## Docs first

Never assume a version. Read `package.json` and `npm ls`, then the docs for those versions. When a skill and the installed package disagree, trust the package source.

- **Next.js.** Use the bundled docs in `node_modules/next/dist/docs/`. Next.js 16 uses `proxy.ts`, not `middleware.ts`.
- **Clerk.** Use the Clerk skills (`clerk`, `clerk-setup`, `clerk-nextjs-patterns`, `clerk-billing`) and the Clerk MCP.
- **Cloudinary.** Use the Cloudinary plugin's MCP servers and skills (`cloudinary-docs`, `cloudinary-transformations`, `cloudinary-upload`, `cloudinary-next`). For Image Generation read the API reference at https://cloudinary.com/documentation/image_generation_api_reference
- **Prisma and Postgres.** Prisma ORM 8, which is a release candidate. Pin one exact version, because Prisma promises no compatibility between release candidates. Never write version 7 code from memory (`PrismaClient`, `schema.prisma`, `prisma migrate`). Use the Prisma 8 docs, the `prisma-orm-setup` skill, the Prisma MCP, and the PostgreSQL docs for constraints, transactions and locking.
- **Browser.** Use the Playwright MCP for screenshots.

## Who owns what

Each kind of data has one source of truth. Ask before moving a responsibility.

- **Identity.** Clerk owns it, with the themed `<SignIn />` and `<SignUp />`. `proxy.ts` is the optimistic gate with an allow list (`/sign-in`, `/sign-up`, `/pricing`). `requireWorkspace()` in `lib/auth.ts` is the real check, and it goes on the first line of every page, route handler, server action and async part of a layout (a layout can't await at its top under Cache Components). It reads `auth()`, calls `redirectToSignIn()` with no session, and returns `{ userId, workspaceId, plan }`. `workspaceId` (the open team's `org_…` id, or the user id for personal) says whose a row is and alone decides access. `userId` only says who made it (plan 08). `/pricing` is public, so it reads the optional `getWorkspace()` (null when signed out) instead, and nothing else does (plan 10). The proxy's allow list is a plain function, because `createRouteMatcher` is deprecated in `@clerk/nextjs` 7, and the proxy gives a real 307 where a page under `loading.tsx` could only redirect after streaming. Clerk Organizations owns teams, and there is no team table. The account menu is Clerk's preview `<Switcher />`, at the bottom of the sidebar and behind the header avatar, because it puts teams, invitations and settings in one menu (plan 08). Sender names are read from Clerk when a team chat opens. A thin `User` row (its id is the Clerk user id) is inserted with the first write, for foreign keys. Never copy email, name or plan.
- **Plans.** Clerk Billing owns who is on which plan. The plans are `free`, `pro` ($19, a person) and `team` ($49, an organization, 5 seats), plus `unpaid`, a team without a subscription, whose limit is 0. `planOf()` in `lib/entitlements.ts` is the only code that decides a plan. It asks Clerk's `has()`, always as `org:team` or `user:pro`, because an unscoped check mixes a person's plan with a team's, and `requireWorkspace()` returns the answer as `plan`. `lib/plans.ts` holds every price, limit, seat count and feature (`four_variations`, `full_history`), so what is sold is what is allowed. HD is off the cards until it is built. `lib/billing.ts` opens checkout only while Clerk's price matches, and `check:billing` compares the two. Free and unpaid teams see chats from the last 30 days, and every write to a chat asks `chatIsOpen()` (plan 11).
- **Data.** Postgres through Prisma 8, and not MongoDB, because the data is relational and credits need transactions, foreign keys and check constraints. The contract is `prisma/contract.prisma` and migrations are in `migrations/` (committed, and never edited once applied). There is one client, in `prisma/db.ts`. Queries live in `lib/data/`, and every function takes the session's `Caller` and filters by `workspaceId`. `lib/data/studio.ts` reads Postgres, and `lib/data/images.ts` signs a URL for every image it reads, except the seeded `samples/…` ids, which come from `public/samples` (plan 05). Components take view types from `lib/data/types.ts` and never import `lib/data` functions, so swapping the source touches only `lib/data/` (plan 02). Deleting is mark, purge, forget: set `deletedAt`, delete the files, then the rows (they list the files), then the Clerk user last, so the same button finishes a failed delete. Team rows stay, and so does the `User` row as a tombstone. Every transaction that queues a job locks the user, then the chat (plan 12). The agreed model is `docs/data-model.md`. Change it only with the user, and with a migration.
- **Images.** Cloudinary makes and stores every pixel. All calls are in `lib/cloudinary/`, and jobs only call its start, check and find. There is no fake image provider. Headlines, crops and downloads are signed URLs from `lib/cloudinary/ad-image.ts`, because they are cheap to redraw. The headline goes in a cream band under the photo, inside the shape, so it never covers a face or the product (plan 09).
- **Jobs.** `lib/jobs/` claims, starts, completes, fails and settles lost jobs, and reserves (the message first, then a conditional charge). The `Generation` table is the queue and the ledger. Jobs run in `after()` once the transaction commits and check Cloudinary every 2 s, and the studio polls a narrow route per message every 2 s. Every plan is charged in the transaction that queues a job and refunded in the one that fails it (`lib/data/usage.ts`). A refund reads only the job's row, because the plan can change while a job runs (plan 11). A retry is a new row keyed `<failed id>:retry`, because a failed job is final, and it uses an earlier attempt's image or running task before starting a new one, because that is already paid for. The poll also settles jobs live for over 120 s, because `after()` dies with the server (plan 06).
- **Actions.** `lib/actions/` maps each pill to its provider call and credit cost. Edit sends the ad and the chat's product photo to the image model, so the product doesn't drift. Background and Remove are Cloudinary effects, because they change only part of the picture and spare the image credits. A finished job is selected only if its source, or nothing, is still selected, so the user's pick wins (plan 07). The 16:9 fill is one job per ad version, keyed `<asset id>:fill`, started by its own button and never selected, because it is a shape of the ad and not a new ad (`findAd()` refuses it, plan 09).
- **UI.** Primitives are in `components/ui/` and tokens are in `app/globals.css` (`@theme`). No raw colors, fonts or radii anywhere else. Icons are lucide-react at stroke 1.75. Every primitive and its states are shown on `/design-system`, which is dev only and returns 404 in production. Studio pieces built from them live in `components/studio/`. The studio is `/` (new chat) and `/chat/[chatId]`, in `app/(studio)/` (plan 02).
- **States.** Write hover and focus with the `hovered`, `focused`, `group-hovered`, `within-hovered` and `within-focused` variants, not `hover:` or `focus-visible:`. They also match `data-hover` and `data-focus`, so `/design-system` can show those states at rest.

## Design invariants

Correctness rests on these. Never break one without asking. Every plan says which ones it touches.

1. **Ownership.** Every read and write of user data filters by the session's `workspaceId`. Not in the open workspace and not found render the same not-found page. Under Cache Components it streams after the frame, so it arrives as HTTP 200 with `noindex`, not a 404 status.
2. **Credits move only in a transaction**, together with the job rows they pay for. Use a conditional increment (`used + cost <= limit`), never read first and write later.
3. **Idempotency.** Every paid job has an `idempotencyKey` unique per workspace, so two teammates retrying one ad make one job. A repeat returns the existing job (catch the unique violation, SQL state 23505) and charges nothing.
4. **Status moves forward only.** The order is queued, then running, then succeeded or failed. Each transition is a compare and set (`updateMany` with the expected status), and 0 rows means someone else did it. Failing refunds in the same transaction.
5. **No transaction across a network call.** Run a transaction, then the external call, then another transaction.
6. **Asset pixels are immutable.** Edits create a new `Asset` with `parentId`. Only cheap presentation data changes in place, which means `Chat.selectedAssetId` and an asset's headline.
7. **Derive cheap, store expensive.** Crops, headlines and formats are signed URLs. Generative fill and upscale run once as jobs and are stored, with at most one live job per source image and action.
8. **Deterministic public IDs.** Results live at `generations/<generationId>`, so a retry or the sweeper finds what already exists.
9. **Validate at every boundary** with zod. That covers actions, route handlers, provider responses and model output.
10. **Every external call has a timeout.** Retry only idempotent calls, and never send the start of a paid task again. An unknown start looks for its result until the deadline, then completes or refunds. An effect URL may be asked for again, because it names one stored result (plan 07).

## Cost safety

- A **generation** is one image made by AI. Generate costs 1 per variation. Edit, Background and Remove cost 1 each. The 16 by 9 fill costs 1, once per asset. Headline, crop and download cost 0. The limits are counted per UTC calendar month, and they are 10 generations and 2 variations on Free, 200 and 4 on Pro, and 600 and 4 on Team, shared by its members. A prompt makes 2 by default, and 3 or 4 on Pro and Team. The free image add on makes about 8 ads a month for the whole app, so buy a bigger one before selling for real (plan 11).
- Save every AI result as its own Cloudinary asset before doing anything else to it. Chained AI effects in one URL run again and bill again for every step.
- Strict transformations and restricted fetched URLs are on, and every image is `authenticated`, so the browser only gets URLs the server signed. A setting is only a claim until `npm run check:uploads` proves it.
- There is no fake image provider. Test credits, ownership and status changes straight against the database, and test failures with requests Cloudinary refuses, because those start nothing. Each plan states a small real budget, usually 2 to 4 generations, for one end to end check, and the agent asks before going over. An ad costs 6 Image Generation credits and an Edit 8, and the free add on has 50 a month, so check the balance first. Background and Remove use the account's transformation credits instead (about 0.23 and 0.05 of 25).

## Rules

- Secrets live in `.env` (ignored by git) and are named in `.env.example`. Only `NEXT_PUBLIC_` values reach the browser.
- Every server action and route handler starts with `requireWorkspace()`, then validates input, then scopes by `workspaceId`. Server actions are public endpoints.
- Prompts can be up to 500 characters. Uploads can be JPG, PNG or WebP up to 10 MB.
- Raw SQL goes only through the `db.raw.sql` builder, and never from strings you join yourself.
- Ask before adding a dependency or service, changing a schema that holds data, deleting data, resetting the database or deploying.
- Whenever you need input, use the question panel with two to four options, the recommended one first, and batch the questions.
- Keep code plain and readable.

## Building from designs

Designs arrive as images attached to the prompt. Pages match them in layout, spacing, colors, type, radii, icons and copy.

- A UI plan describes the design well enough to build without the image. Map every value to a token and list the missing ones as proposed tokens.
- For photos the design shows but the repo lacks (product shots, ad examples, avatars), ask in the question panel before building whether the user will provide them or you should use free stock images (Unsplash, Picsum) for now. Mark stock images as placeholders, list them in the plan, and allow their host in `next.config.ts`. Look at each one at full size before using it. Brand labels hide at thumbnail size (plan 02 caught a "Miss Dior" label).
- Anything without a data source yet is a decision in the plan, and is never faked. Designs are desktop, so derive the phone layouts and list the choices.
- After building, screenshot at 1440 px and 390 px, compare, list the differences, fix them, and repeat.

## Known gotchas

- **Prisma 8.** The contract file must start with `// use prisma-8`, or `contract emit` skips it silently. Run `npx prisma contract emit` after every change. There is no `PrismaClient` and no driver adapter, and queries go through `db.orm`. The config file is `prisma.config.ts`, and it starts with `import "dotenv/config"`. Keep one client on `globalThis`, or hot reload opens new connections.
- **Migrations, seed and Studio.** `migrate dev`, `migrate deploy`, `migrate reset` and `db push` do not exist in Prisma 8. Plan with `migration plan`, apply with `db migrate`, and trust `npx prisma migration status` for what is applied. `db update` changes the database straight from the contract without a migration file, so never use it. Prisma 8 has no seed command and no Studio. Seed with a plain script that imports `db`, and browse data with Prisma 7's Studio from outside the project. `package.json` isn't ESM, so scripts wrap their work in `main()` (no top-level await), and ORM `.all()` returns a thenable, not a `Promise`.
- **Contract rules.** Write check constraints and partial indexes in the contract (`@@check`, and `where` on `@@index`), then read the planned migration SQL to confirm they are there. Their SQL is never parsed, so quote camelCase columns (`"parentId"`), or Postgres reads `parentid` and the migration fails. Prisma 8 enums are `text` columns with a generated CHECK, because a column can't use a native Postgres enum. `onDelete` defaults to `Restrict`, so write it on every relation (`NoAction` for the same-chat keys, or a cascade is blocked).
- **Prisma writes and errors.** Prisma 8 has no `{ increment: n }`, so the conditional charge (`used + cost <= limit`) is one raw SQL statement through `db.raw.sql`, inside the transaction. There are no P2002 style codes. A unique violation has `error.sqlState` 23505. Foreign key (23503) and check (23514) are Postgres's own codes, and arrive the same way, with `error.constraint` (plan 04). Inside `tx.transaction(inner => …)` query through `inner`, not `tx`.
- **Prisma Postgres URLs.** Use `postgres://…` with `sslmode=verify-full` (`require` makes `pg` warn). The `prisma+postgres://accelerate…` URLs are retired on 1 Dec 2026. A database from `npx create-db` is deleted after 24 hours unless you claim it.
- **Next.js 16.** Call `connection()` (from `next/server`) before `new Date()` or `randomUUID()` in a server render, inside a Suspense boundary. Call `refresh()` (from `next/cache`) before `redirect()`, or the header's usage pill keeps its old number. In `error.tsx`, use `retry`, not `reset`.
- **Image Generation.** It uses `image_to_image` with `gpt-image-2.5-flare-edit` (only `-edit` ids work there) at 1024 × 1280, `"async": true`, one image per request, takes about 36 s, and refers to the photo by its `asset_id`. A bad photo answers `MG_00706`, which the docs don't list. It ignores the preset's `type`, so results land as public `upload` and the job renames them to `authenticated`. A repeat start to the same public id bills again. A key without upload permission returns a temporary image, which counts as a failure. A 403 "no active subscription" means the add on was never activated.
- **AI edits by URL.** An eager AI edit must match the delivered URL exactly, and saving results as new assets avoids this. `f_auto` and widths run the AI again on AI URLs. A failed AI transformation that runs on request only shows in `X-Cld-Error`. Give up after 90 s and refund. Cloudinary checks the signature against the plain words, so sign first and encode after, or any space answers 401 (`effectUrl`, plan 07).
- **Uploads.** Server Actions reject bodies over 1 MB. The browser posts to Cloudinary with params the server chose and signed (never sign params the browser chose), and the server confirms the file with the Admin API before any row is saved. Strict transformations block the unsigned URLs that `CldImage` makes. The browser sends back only the upload id, never a path, and the server rebuilds `users/<userId>/uploads/<uploadId>` from the session, so another user's file can't be named (plan 05). A team's photos go in `teams/<orgId>/uploads/`, so deleting a person never takes them (plan 08). The account is in dynamic folder mode, so set `asset_folder` as well as the path in `public_id`. The SDK's `timeout` option never aborts, so wrap calls in our own timeout.
- **Signed URLs and text layers.** For text, sign it encoded once and send it encoded twice, or it answers 401. Letters the font lacks become boxes and a word wider than its line disappears, both with a 200, so `lib/actions/headline.ts` rules them out first (plan 09). Use the default signature length, because this account answers 401 to `long_url_signature`. Signed images are `unoptimized` in `next/image`, because the optimizer would keep and serve its own copy of a private photo (plan 05).
- **Clerk Billing.** Dev uses Clerk's test gateway (card 4242 4242 4242 4242). Production needs your own Stripe, and only USD works. The plan is in the session token, which lives 60 s, so ask for a new one after a payment (`getToken({ skipCache: true })`), and expect an ended plan to work up to a minute more. `clerkClient()` reads the request, so inside `"use cache"` use `createClerkClient()`. Seats come from the instance's limit of 5 members, not from the plan (plan 11). Its checkout and subscription buttons throw when their payer isn't open, so draw them through `components/pricing/checkout-button.tsx`. Clerk's own Delete account must be off in the dashboard, because it skips our clean up (plan 12).
- **Clerk theming.** Variables on `ClerkProvider` point at tokens (`var(--color-ink)`). Put `elements` classes on each component, because on the provider they leak into the profile modal. Clerk caps inputs at 36 px, so add `max-h-none`. The Clerk CLI writes keys to `.env.local`, so move them to `.env`. Clerk's CSS is in no layer and beats Tailwind's utilities, so keep `cssLayerName: "clerk"` and `@layer theme, base, clerk, components, utilities;` at the top of `globals.css`. Its `cardBox` hides overflow and is 2 px narrower than its card, so keep `overflow-visible` on it, or input edges, focus rings and the "Last used" badge get cut. The account menu is experimental, so `@clerk/nextjs` is pinned to an exact version, and recheck the menu before upgrading. Mount it only in the browser, because its provider reads the clock and breaks prerendering. Inside a modal `<dialog>`, wrap it in Clerk's `PortalProvider`, or it opens behind the dialog. All tabs share one session cookie, so new-chat forms send the workspace they were drawn for, only to be compared (plan 08).
- **Grid overflow.** Grid items default to `min-width: auto`, so one nowrap or sideways-scrolling child widens the whole column at 390 px. Give grid items `min-w-0`, or use `minmax(0,1fr)` tracks. In a fixed-height layout, also pin the row (`grid-rows-[minmax(0,1fr)]`), or it grows with its content and the page scrolls instead of the columns. Put `relative` on a scrolling list, or the `sr-only` labels inside it make the page scroll.
- **CSS.** Write custom breakpoints in rem (`min-[85rem]:`), because a px one loses to `lg:` (plan 10). There is no tailwind-merge, so a `className` never beats a base class a primitive already sets (`size-9` against `size-12`: whichever comes later in the stylesheet wins). Use the component's prop, or a responsive variant (`max-md:`, `md:`), which always wins. Turbopack's dev cache can serve an old `globals.css`. Delete `.next/dev` and restart `npm run dev`. React passes a dialog's `close` and `cancel` events up to a dialog around it, so stop them in the inner one (plan 12).

## How we build features

**Design session** ("plan with me", "walk me through", "interview me"). No code. Start from zero and go step by step, first what the app remembers, then the tables, then one at a time. Ask one or two simple questions per turn, each with a recommended answer and its trade off. Save the hard questions for last, and push back when an answer breaks an invariant. Finish with a summary to approve, then write the document and add a line here pointing at it.

**Small change** (a one sentence diff), or "just do it". Do it, run the checks and report.

**Anything bigger.**

1. **Understand.** Load every skill the request names and any that fits. Study attached designs, the code involved and the docs for every API.
2. **Ask.** If scope, behavior, data shape or cost is unclear, ask in the question panel. Pick sensible defaults for the rest and list them.
3. **Plan.** Copy `prompts/TEMPLATE.md` to `prompts/NN-feature-name.md` and fill it in, including the Design section. Set its status to `review` and index it. The plan must be self contained, so a fresh session can build from this file plus the plan.
4. **Stop for approval.** Write no app code until the user approves. Summarize in five lines and ask with three options, "Approve and build now", "Approve, I'll build in a fresh session" and "Change something".
5. **Build** step by step ("build plan NN" starts here). Tick and commit each step as its check passes. If a step needs something the plan didn't approve, stop and ask.
6. **Verify** with evidence. Run every check in the plan's Verification section and show the output. Always: `npm run lint`, `npm run typecheck` and `npm run build` pass. Schema changes have a committed migration and `npx prisma migration status` is clean. Data pages handle loading, empty and error states, and match the design at 1440 px and 390 px. Every new entry point checks session, input and ownership, and every paid path refunds on failure.
7. **Close out.** Write `## Result` and `## What we learned`, set the status to `done`, and update the index. Propose edits to this file, with one line and its reason for each lasting choice the plan made. Rewrite or delete stale lines, and keep it under 170 lines. Ask before saving.

## Reporting

End every code change with these headings, in this order, and leave out the empty ones. **Done** (the outcome, then each file changed and how). **Verified** (each check with ✅ or ❌ and its evidence, and never ✅ without running it). **Design** (the principle applied and the invariants touched). **Spent** (real generations and Cloudinary credits used). **You need to** (actions only the user can take). **Test it yourself** (numbered steps, ending with a line that starts with `Expected`). **Notes** (defaults, trade offs and follow ups).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
