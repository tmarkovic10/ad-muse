# 06 · First real ads (Cloudinary Image Generation)

Status: done

**Request:** Generate real ads with Cloudinary's image generation using the Cloudinary skills and the GPT image 2.5 model. Whenever the user sends a prompt in a new chat or in one they already have, make 2 variations from the chat's product photo, save each one as its own private image in Cloudinary, and show each one in the chat as it goes from waiting for generating to done or failed, with a way to retrieve the failed ones.

## Goal

A signed-in user sends a prompt, in a new chat or an existing one, and gets 2 real ads made from that chat's product photo. Each ad has its own tile that moves from Waiting to Generating to the finished image or Failed, without a reload. A failed tile has its own Retry, which replaces only that ad. Every finished ad is a separate private image in Cloudinary, shown through a signed URL.

## Out of scope

- Charging credits and enforcing the monthly limit (billing plan).
- Editing an ad. The composer's Edit mode keeps saying it isn't connected. Also Background, Remove, 16:9 fill, headline and download.
- 3 or 4 variations. They stay locked in the picker.
- Saving which ad the user clicked. The click works as today and is lost on reload.
- A scheduled sweeper. This plan recovers a stuck job only when its owner opens the chat.
- Creative directions (`Generation.direction` stays null).

## Decisions

Answered by the user:

- **Model: `gpt-image-2.5-flare-edit`**, because people wait for it in a chat. The `-edit` id is needed: `image_to_image` accepts only edit models.
- **Nothing is charged yet.** Each `Generation` records `cost` 1 and `UsageMonth.used` isn't touched. A `UsageMonth` row with `used` 0 is still inserted if missing, because `Generation` has a foreign key to it. Accepted risk: nothing stops a user from spending the shared Cloudinary quota.
- **Retry replaces only the failed ad, in place.** "Retrieve" in the request is read as "retry".

Defaults picked:

- **A retry is a new `Generation` row with the key `<failed id>:retry`.** A failed job is final (invariant 4), so it can't go back to waiting. The existing unique key then allows one retry per failed job, so a double click makes one, with no migration. The chat shows the newest attempt in the original's position.
- **A retry looks for the earlier image first.** An ad that finished after we gave up is already paid for, so it is moved to the retry's address and used. If the earlier task is still running, the retry waits for it and starts nothing.
- **Always 2 variations, set on the server.** The number the form sends is ignored.
- **Each prompt stands alone.** The model gets the product photo and this prompt, not earlier prompts or ads. "Make it darker" therefore makes a new dark ad and doesn't change the last one. That is the Edit plan. The composer's placeholder changes from "Describe your next edit…" to "Describe your next ad…" to say so.
- **The prompt sent is a short template around the user's text**: make an ad from photo [1], keep the product's shape, colors and label exactly, add no text or logos unless asked. The two variations differ by one composition line (product centered, or off-center from a lower angle), because GPT Image has no seed. The full text is saved in `Generation.prompt` and sent unchanged.
- **Size 1024 × 1280 (4:5), PNG.** 4:5 matches the preview. The API's named ratios don't include it, so the size is sent in pixels. PNG keeps full quality for later edits. If the model answers with another size, the row stores the real one.
- **A new prompt clears `Chat.selectedAssetId`**, so the preview moves to the new ads. The first to finish is selected, unless the user clicked one.
- **No new dependency and no upload preset.** The SDK has no Image Generation call, so this uses `fetch` with Basic auth. A preset's `type` is ignored for generated images, so it can't make them private.
- **"Credits refunded" goes away**, because nothing was charged. A failed tile gives the reason instead.

## Context

- Skills: `cloudinary-docs`, `cloudinary-upload`, `prisma-8`.
- Docs: https://cloudinary.com/documentation/image_generation_addon.md, the OpenAPI file https://cloudinary.com/documentation/schemas/media-generation-api/schema.yml, and Next.js `after`, `background-jobs`, `maxDuration` and `route-handlers` in `node_modules/next/dist/docs/app/`.
- Read from the account, nothing generated: Free plan, Image Generation used 4 of 50 credits this month. An unknown task id answers 400 `MG_00002`.
- Code: `lib/data/`, `lib/cloudinary/`, `app/(studio)/`, `components/studio/`, `scripts/check-*.ts`, `prisma/contract.prisma`. `docs/data-model.md` §3 and §4.
- Builds on plans 02 (tiles), 04 (tables) and 05 (private photos, `asset_id`, signed URLs).

## Design

- **Principle:** save the intent first, then do the slow work. The job row exists before Cloudinary is called, and its id is the image's address, so any later process can find out what happened.
- **Data:** no migration. New rows in `Message`, `Generation`, `UsageMonth` (`used` 0) and `Asset` (`kind = result`, `parentId` = the photo).
- **Flow, send a prompt:**
  1. `sendPrompt`: `requireUserId()`, then zod. Follow-ups now need an `idempotencyKey` too. A new chat confirms its photo first, as in plan 05 [network call].
  2. [transaction] Refuse a deleted user. Create the chat and photo if new, otherwise read the chat by `userId` with its first upload. Then: `Message` → `UsageMonth` if missing → 2 queued `Generation` rows with keys `<message key>:1` and `:2` → clear the selection and bump `updatedAt`.
  3. A repeat (23505) returns the saved chat and starts nothing.
  4. `after()` runs both jobs side by side. A new chat redirects. A follow-up refreshes in place and clears the box.
- **Flow, run a job (`lib/jobs/run.ts`):**
  1. [transaction] Claim: queued → running, sets `startedAt`. 0 rows means someone else has it, so stop.
  2. A retry first checks its earlier attempts [network call].
  3. [network call] Start `image_to_image` with `async: true`, the photo's `asset_id` and `public_id` `generations/<id>`. 30 s limit, never sent twice.
  4. [transaction] Save `providerTaskId`.
  5. [network call] Check the task every 2 s, up to 90 s after `startedAt`.
  6. [network call] Rename the image from `upload` to `authenticated`, and validate the answer with zod.
  7. [transaction] running → succeeded, create the `Asset`, and select it only if nothing is selected.
- **Flow, show progress:** while an ad is live, the chat polls `GET /api/messages/[messageId]` every 2 s. It returns only job ids and statuses, filtered by `userId`. When one changes, the page refreshes and signs the new URLs.
- **Flow, recover:** when that poll finds a job still live 120 s after its last step, it runs `recover()` in `after()`. A job that never started is failed. One that started is looked up at its address, then completed or failed.
- **Invariants:** 1 (every query takes `userId`; the poll answers the same for missing and not yours). 2 isn't exercised, because no credits move. 3 (keys on messages, jobs and retries). 4 (compare and set, and a retry is a new row). 5 (steps above). 6 and 8 (one new asset per job, at its id). 9 (zod on the action, route and every Cloudinary answer). 10 (own timeouts, and a start is never repeated).
- **Failure modes:**
  - Cloudinary refuses the start (4xx): nothing was made. Fail at once with a plain reason: content check, out of image credits, photo missing, or too busy.
  - The start times out or answers 5xx: it may have started. Look at the address every 5 s until the deadline, then fail. Never resend.
  - The task reports failed, or only a temporary image comes back: fail.
  - A status check fails: keep checking until the deadline.
  - The server dies before the claim, during the wait, or after the rename: `recover()` settles it on the next view.
  - One ad fails and the other succeeds: each has its own row, so the good one stays.
- **Trade-offs:** `after()` with recovery on view, not a durable queue such as Workflow SDK. A queue survives crashes without a visit but adds a service, and the job table already holds what recovery needs. Polling, not webhooks, because a webhook needs a public URL and local development has none.
- **Known gap:** Cloudinary creates the image as a public `upload`, so it is public for a moment (about 2 s, longer after a crash) at an address containing a random uuid. A failed job's late image stays public until a retry or the future sweeper handles it.

### UI

No new design. The tiles, tokens and layout from plan 02 stay.

- The view type `Generation` becomes a list of `ads`, each with its own status, image and reason. `VariationGrid` and `PreviewPanel` draw each tile from its own ad, where today one status covers all.
- Failed tile: "Failed", with a small Retry under it. The reason shows once under the row, for example "Cloudinary's content check refused this prompt. Reword it and send it again."
- Reply line: "On it. Making 2 ads now.", "Here are 2 ad concepts.", "Here is 1 ad. The other one didn't work." or "That didn't work."
- The preview shows the selected ad, or the newest message's state.
- Status changes are announced to screen readers, and the existing shimmer respects reduced motion.
- The new chat hint becomes "Makes 2 ads. About 30 seconds."
- `/design-system` shows a mixed row: one done, one failed with Retry.

## Cost

- Each prompt makes 2 generations, and each retry makes 1, or 0 if it finds the earlier image.
- **Tests make 4 real ads:** 2 in a new chat and 2 in a follow-up. Everything else is free: refused starts, database checks, and a retry that finds an image we uploaded ourselves.
- **Your quota is small.** One Cloudinary credit is about 1 US cent. Cloudinary's own Flare example used 4 for one image. At that price the 46 credits left are about 11 ads, or 5 prompts, this month. The first test measures the real price. If an ad costs more than 8 credits, testing stops and asks.

## Steps

- [x] 1. `lib/cloudinary/generation.ts`: `startGeneration`, `checkTask`, `findResult`, `makePrivate`, with zod and timeouts. Add `npm run check:provider`, which proves refusals for free (unknown photo, bad task id, wrong key). (check: the script passes and credits used don't change)
- [x] 2. `lib/actions/generate.ts` (prompt template, model, size, cost) and `lib/jobs/` (claim, complete, fail, run, retry, recover). (check: typecheck)
- [x] 3. `lib/data/studio.ts`: save messages with their jobs for new chats and follow-ups, per-ad view types, and the status read. (check: step 4's script)
- [x] 4. `scripts/check-jobs.ts` and `npm run check:jobs`. (check: every line passes, and it cleans up its rows and files)
- [x] 5. `sendPrompt` for both cases, a `retryAd` action, the status route, `after()`, and `maxDuration` 150 on both pages. (check: typecheck, and a signed-out request gets nothing)
- [x] 6. Tiles, Retry, polling, preview, composer key and copy, `/design-system`. (check: a seeded chat goes from waiting to failed in the browser for free, because its sample photo isn't in Cloudinary)
- [x] 7. The 4 real ads, measuring credits after the first 2. (check: 4 private images, 4 `Asset` rows)
- [x] 8. Update `docs/data-model.md` (retry key, uncharged cost), then lint, typecheck and build.

## Files

- Create: `lib/cloudinary/generation.ts`, `lib/actions/generate.ts`, `lib/jobs/transitions.ts`, `lib/jobs/run.ts`, `app/api/messages/[messageId]/route.ts`, `components/studio/use-live-ads.ts`, `scripts/check-provider.ts`, `scripts/check-jobs.ts`.
- Change: `app/(studio)/actions.ts`, `app/(studio)/page.tsx`, `app/(studio)/chat/[chatId]/page.tsx`, `lib/data/studio.ts`, `lib/data/types.ts`, `components/studio/` (`studio-chat`, `variation-grid`, `ad-tile`, `preview-panel`, `composer`, `new-ad-form`, `form-state`), `app/design-system/studio-demos.tsx`, `scripts/check-uploads.ts` (new function signature), `package.json`, `docs/data-model.md`, `prompts/README.md`.

## Acceptance criteria

- WHEN a user sends a prompt in a new or existing chat THE APP SHALL save the message with 2 waiting ads before calling Cloudinary.
- WHEN an ad changes state THE APP SHALL update its tile within about 3 seconds, without a reload and without changing the other tile.
- WHEN an ad finishes THE APP SHALL store it as `authenticated` at `generations/<job id>`, and its unsigned URL SHALL be refused.
- WHEN an ad fails THE APP SHALL show a reason and a Retry on that tile only.
- WHEN Retry is pressed twice THE APP SHALL start one job.
- WHEN an earlier attempt's image exists THE APP SHALL use it and start no new generation.
- WHEN the server dies during a job THE APP SHALL settle that ad the next time its owner has the chat open.
- WHEN a user asks for another user's message status or retry THE APP SHALL answer as if it didn't exist.

## Verification

- `npm run check:jobs` proves the principle on the real database, with no generations: five claims at once and one wins; five sends with one key make one message and 2 jobs; five retries make one job; complete and fail race and one wins; a finished job never changes again; user B can't read or retry A's job; `UsageMonth.used` stays 0; an uploaded stand-in at a failed job's address is adopted by its retry; a job left running is completed by `recover()` when its image exists and failed when it doesn't.
- `npm run check:provider`: refusals, with the credit count before and after.
- In the browser: new chat, follow-up, one good and one failed ad side by side, Retry, a reload while generating, and a server restart while generating.
- After the real ads: unsigned URLs for all 4 are refused, and signed ones load.
- Screenshots of waiting, generating, done and mixed at 1440 px and 390 px.
- `npm run check:db`, `npm run check:uploads`, `npm run lint`, `npm run typecheck`, `npm run build`.

## Risks and open questions

- **No spending limit until billing.** Don't deploy publicly before then.
- **1024 × 1280 is untested on this model.** If it is refused, which costs nothing, use the named ratio 3:4.
- **The real price and time per ad are unknown** until step 7.
- **A stuck ad waits for its owner to open the chat**, until the sweeper exists.
- **The billing plan** must start its audit from a month where charging was on, because these jobs record a cost that was never charged.

## Result

Built in steps 1 to 8. Both a new chat and an older one make 2 real ads from the product photo, each private at its own address, and the tiles update live.

- **Real price and time:** 6 Cloudinary credits and about 36 s per ad. The 4 test ads used 24 credits (4 to 28 of 50 this month), so the 22 left are 3 ads, or 1 full prompt.
- **1024 × 1280 is accepted** and comes back exactly that size, as a PNG of 1.5 to 2.3 MB.
- **The crash test used real ads.** A production server was killed while both were being made. After a restart, the open chat completed both at 124 s with no new generation.

What differed from the plan:

- A bad photo is refused with `MG_00706`, which isn't in the docs (they list `MG_00704`). Both are handled.
- `check:provider` doesn't test an unknown model. Cloudinary checks the photo first, so that test would prove nothing.
- On phones, Retry fills its tile's width. It was wider than the tile.
- The sample chats' waiting and generating ads are old, so opening one now marks them as interrupted.

Not tested: a real content refusal, running out of credits, a start that times out, and a retry that starts a fresh paid image (it runs the same code as a first attempt). Where a failed task puts its reason isn't documented, so the first real one is logged with its field names.

One-pass prompt: "On every prompt, save 2 queued Generation rows, then in after() start gpt-image-2.5-flare-edit at generations/<id>, poll the task, rename to authenticated and complete by compare and set. Poll a narrow route for live tiles, retry as a new row keyed <failed id>:retry that first looks for the earlier image, recover stale jobs from the poll, and charge nothing."

## What we learned

Write down the work before starting it, and give the result an address you already know. Then a crash isn't a special case: whoever looks next checks that address and finishes the job. A retry works the same way, and it looks for what was already paid for before it pays again.
