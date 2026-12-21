# 07 · Edit, Background and Remove, with versions

Status: done

**Request:** Make the edit, background, and remove pills work on the selected ad using the Cloudinary skills. Every edit saves a new version linked to the one it came from, so the user can go back to any version and keep editing from there.

## Goal

A signed-in user selects an ad and presses Edit, Background or Remove. They get one new version of it, saved as its own private image and linked to the version it came from. A Versions row under the preview shows the original and every edit. Clicking any of them selects it, the choice survives a reload, and the next edit starts from it.

## Out of scope

- Charging credits and enforcing the monthly limit (billing plan). `cost` 1 is recorded, as in plan 06.
- 16:9 fill, headline, upscale, and the Download and Resize behavior.
- Cutting out the product on a transparent background.
- Undo and redo buttons, naming versions, and deleting versions.
- Painting a mask or choosing a region.

## Decisions

Answered by the user:

- **Versions live in a row under the preview**, oldest first. It appears once an ad has an edit. Every version also stays in the chat.
- **Background makes a new scene, and its text is optional.** With no text, Cloudinary picks a scene that fits the product.
- **Edit sends two images: the selected ad as [1] and the chat's product photo as [2].** The photo is only a reference for label, shape and colors, so the product doesn't drift over many edits.

Already agreed in `docs/data-model.md`: each pill is a `Message` with `sourceAssetId`, the link between versions is `Asset.parentId`, Edit uses `image_to_image`, and Background and Remove use Cloudinary's effects.

Defaults picked:

- **One result per edit**, cost 1.
- **Background and Remove use `e_gen_background_replace` and `e_gen_remove`, not the image model.** They change only part of the picture and use the account's transformation credits. An Image Generation edit uses about 6 of the 22 credits left this month. Background replace is in beta at Cloudinary.
- **Edit keeps `gpt-image-2.5-flare-edit` at 1024 × 1280**, the model chosen in plan 06.
- **Remove also removes the object's shadow.** Commas separate things: "the cup, the spoon" becomes `prompt_(the cup;the spoon)`.
- **The user's words are cleaned before they go into a URL.** Only letters, numbers, spaces, hyphens and apostrophes stay, because `, ; / ( ) :` are syntax and could add other effects. If nothing is left, Remove asks for text. The SDK turns spaces into underscores, so we encode the text ourselves.
- **Each Background job gets a seed, saved in its `prompt`.** The same words on the same ad then give a new scene, while a Retry asks for exactly the same URL.
- **Two edits of the same ad can run together.** They become siblings.
- **The pills are off until an ad is selected.** The mode stays on after sending, so the user can keep refining.
- **Generate still starts from the product photo**, not from the selected ad.

## Context

- Skills: `cloudinary-docs`, `cloudinary-transformations`. `prisma-8` and the Next.js docs for `useOptimistic`, server actions and `refresh` are to be read before building.
- Docs (all under https://cloudinary.com/documentation/): `generative_remove.md`, `generative_background_replace.md`, their `transformation_reference_e_effect_…` pages, `transformation_counts.md`, `eager_and_incoming_transformations.md`, `control_access_to_media.md`, `image_generation_addon.md`.
- Facts from them: an effect URL answers 423 while the image is being made. The result is then stored, and the same URL serves it again. Background replace counts 230 transformations and remove counts 50. Neither works on another site's images, and remove needs an image without transparency. `gpt-image-2.5-flare-edit` takes up to 4 reference images, numbered `[1]`, `[2]`.
- Read from the account, nothing generated: Image Generation used 28 of 50. Account credits used 0.3 of 25, where 1 credit is about 1,000 transformations. Files are limited to 10 MB.
- Builds on plans 02 (preview), 04 (tables), 05 (private images) and 06 (jobs, retry, recovery).

## Design

- **Principle:** versions are a tree of images that never change. Going back is only moving a pointer (`Chat.selectedAssetId`), so nothing is ever undone or lost.
- **Data:** no migration. The tables already hold `MessageAction`, `sourceAssetId`, `parentId` and `selectedAssetId`. `Generation.prompt` stores the full model prompt for Edit, and the effect string for the others, for example `gen_background_replace:prompt_a marble table;seed_48213`.
- **Flow, send an edit:**
  1. `sendPrompt` with `mode` edit, background or remove: `requireUserId()`, then zod. Edit and Remove need text, and all three need `sourceAssetId`.
  2. [transaction] Refuse a deleted user. Read the source by `id`, `chatId`, `userId` and `kind = result`. Create the `Message`, then one queued `Generation` with key `<message key>:1`, the source's `direction` and its `prompt`. Set `Chat.selectedAssetId` to the source and bump `updatedAt`.
  3. A repeat (23505) returns the saved chat and starts nothing.
  4. `after()` runs the job, and the page refreshes in place.
- **Flow, run an Edit:** the same as plan 06, with two reference images.
- **Flow, run a Background or Remove:**
  1. [transaction] Claim: queued → running.
  2. [network call] Look at `generations/<id>` and at earlier attempts, in case the image exists.
  3. [network call] Request the signed effect URL for the source, as PNG. On 423, a timeout or a 5xx, ask for the same URL again every 3 s until 90 s after the start. Another 4xx fails the job, with `X-Cld-Error` in the server log.
  4. [network call] Upload from that URL to `generations/<id>` as `authenticated` with `overwrite: false`, and validate the answer with zod. No AI effect is ever in a URL the browser gets.
  5. [transaction] Complete.
- **Flow, complete (all actions):** running → succeeded, then create the `Asset` with `parentId` = the source. Select it only if the chat's selection is still the source, or empty. If the user picked something else meanwhile, their pick stays.
- **Flow, go back:** clicking a version shows it at once (`useOptimistic`) and calls `selectAd(chatId, assetId)`. The server checks the session and input, then updates `Chat` by `id` and `userId`, only for a `result` image of that same chat. This replaces today's local pick, which is lost on reload.
- **Flow, retry and recover:** Retry copies the failed job's action, source, direction and prompt. For Background and Remove that means the same URL, so an image Cloudinary finished late is reused, not made again. `recover()` is unchanged: it completes the job if the image is at its address, and otherwise fails it.
- **Invariants:** 1 (source, selection and retry all filter by `userId`). 2 isn't exercised, because no credits move. 3 (message key, retry key). 4 (compare and set). 5 (steps above). 6 (an edit is a new `Asset`, and only the selection changes in place). 7 and 8 (each result is stored once, at its job's id). 9 (zod on input and answers, plus the cleaned effect text). 10 (own timeouts). An Edit's start is never repeated. An effect URL may be asked for again, because it names one stored result, and step 7 proves that.
- **Failure modes:**
  - The effect is refused, or the source is missing: the job fails with a reason and a Retry. The source ad stays selected.
  - The effect takes over 90 s: the job fails. Retry picks up the finished image from the same URL.
  - The upload fails after the effect worked: try again until the deadline, then fail. Retry reuses the stored effect.
  - The server dies: the poll settles the job after 120 s, as in plan 06. Retry then reuses whatever was finished.
  - Remove doesn't find the object: Cloudinary may return the picture unchanged. We can't detect that reliably, so the reply never claims the object is gone.
  - Cloudinary's safety check may return a blurred image. It counts as a result, and the user goes back a version.
- **Trade-offs:** effects for Background and Remove, not the image model for all three. One path for everything would be less code and might follow complex requests better, but it redraws the whole picture and uses the scarce credits. Uploading the effect's result, not showing the effect URL, because each new size of an AI URL would run and bill the AI again.

### UI

No new design. Everything uses plan 02's tokens and primitives.

- **Composer pills:** Generate, Edit, Background, Remove, Resize, New chat. Edit, Background and Remove are toggles and only one can be on. Icons are `Pencil`, `Image` and `Eraser`. The row already scrolls sideways on phones.
- **Above the input, when a mode is on:** a small mono line naming the target, such as "Editing Ad 2" or "Editing Ad 2 · Background".
- **Placeholders:** "Describe your edit…", "Describe the new background, or leave it empty…", "What should go? For example, the cup…".
- **Chat:** the user's bubble has a small label such as "Background · Ad 2". An empty Background reads "Surprise me with a new background." The reply is "On it. Making the new version now.", "Here is the new version." or "That didn't work.", with the usual tile and Retry.
- **Preview:** the large image stays on the source while its edit runs. Below the current variations, the Versions row scrolls sideways. Each tile has a mono caption: "Ad 2", "Edit", "Background" or "Remove". A running edit shows as a live tile at the end, and failed ones stay in the chat only. For a selected edit, the variations row shows the ads its original came from.
- **Labels** come from the parent, such as "Background of Ad 2", and are never stored. Edits don't use up ad numbers.
- **`/design-system`** shows the Versions row with a selected version and a running one.
- Selection is announced with `aria-pressed`, and the row is a labelled list.

## Cost

- Edit, Background and Remove record 1 generation each.
- **Tests make 4 real images:** 1 Edit (about 6 of the 22 Image Generation credits left, maybe more with two reference images), 1 Background (0.23 account credits) and 2 Removes (0.05 each). If the Edit costs more than 10 credits, testing stops and asks.
- Everything else uses refused requests, small stand-in images and the database, and is free.

## Steps

- [x] 1. `lib/actions/edit.ts`: the Edit prompt, the effect strings, the text cleaning and the seed. `startGeneration` takes a list of image ids. (check: a table of hostile inputs such as `cup;x/e_blur:2000,(a)` stays inside the prompt, and typecheck passes)
- [x] 2. `lib/cloudinary/effects.ts`: request the signed effect URL, wait on 423, and store the result privately. (check: a missing source and a wrong secret are refused, free, added to `check:provider`)
- [x] 3. `lib/jobs/`: queue an edit, run by action, retry any action, and select by compare and set. (check: typecheck)
- [x] 4. `lib/data/`: `editInChat`, `selectAsset`, and view types with action, source, label and version family. (check: step 5)
- [x] 5. Extend `scripts/check-jobs.ts`. (check: every line passes, and it cleans up)
- [x] 6. `sendPrompt` modes, `selectAd`, the composer, the chat labels, the Versions row and `/design-system`. (check: in the browser with sample chats, whose images aren't in Cloudinary, so edits fail for free)
- [x] 7. The 4 real images. (check: the images, the rows and the credits)
- [x] 8. Update `docs/data-model.md` (comma list, seed, retry), then run lint, typecheck and build.

## Files

- Create: `lib/actions/edit.ts`, `lib/cloudinary/effects.ts`, `components/studio/version-row.tsx`.
- Change: `lib/actions/generate.ts`, `lib/cloudinary/generation.ts`, `lib/jobs/transitions.ts`, `lib/jobs/run.ts`, `lib/data/studio.ts`, `lib/data/types.ts`, `app/(studio)/actions.ts`, `app/(studio)/chat/[chatId]/page.tsx`, `components/studio/` (`composer`, `studio-chat`, `preview-panel`, `message-bubble`, `variation-grid`, `form-state`), `app/design-system/studio-demos.tsx`, `scripts/check-jobs.ts`, `scripts/check-provider.ts`, `docs/data-model.md`, `prompts/README.md`.

## Acceptance criteria

- WHEN a user sends an Edit, Background or Remove THE APP SHALL save the message with one waiting job before calling Cloudinary.
- WHEN it finishes THE APP SHALL store a new `authenticated` image at `generations/<job id>` whose `parentId` is the ad it came from, and leave that ad unchanged.
- WHEN the source is still selected at that moment THE APP SHALL select the new version. Otherwise it SHALL keep the user's pick.
- WHEN a user clicks any version THE APP SHALL show it, keep it selected after a reload, and use it as the source of the next edit.
- WHEN an ad has an edit THE APP SHALL show its Versions row, original first.
- WHEN no ad is selected THE APP SHALL turn the three pills off.
- WHEN an edit fails THE APP SHALL show a reason and a Retry, and keep the source selected.
- WHEN a user names another user's ad, another chat's ad or a product photo as the source or selection THE APP SHALL refuse it as not found and write nothing.

## Verification

- `npm run check:jobs`, free, on the real database. **The principle:** edit A into B, go back to A and edit it into C. B and C both have A as parent, and A's row hasn't changed. Also: five sends with one key make one job, picking another ad during an edit keeps the pick, two edits of one ad finishing together select only one, Retry keeps the action and prompt, a crash is recovered, and user B can't edit, select or retry A's ads.
- `npm run check:provider`: effect refusals, with credits before and after.
- Real images, in the browser: Remove on an ad, then Edit that result, then go back to the original and run Background, then Remove from an older version. Reload after each and check the parents in the database.
- **The repeat claim:** ask for one finished effect URL again and see that Cloudinary lists only one stored result for it.
- Unsigned URLs of the 4 results are refused. No image URL in the page contains `gen_`.
- Screenshots at 1440 px and 390 px: each mode, a running edit, the Versions row, and a failed edit.
- `npm run check:db`, `npm run check:uploads`, `npm run lint`, `npm run typecheck`, `npm run build`.

## Risks and open questions

- **How well Background and Remove work on our ads is unknown** until step 7. The label could change slightly at its edges. If a result is poor, stop and ask before moving that pill to the image model.
- **The exact answers of an effect URL** (423, `X-Cld-Error`) on private images are from the docs, not tried yet.
- **The price of an Edit with two reference images** is unknown until step 7.
- **There's no spending limit until billing**, as in plan 06.

## Result

Built in steps 1 to 8. All three pills work on the selected ad, every edit is a new private image linked to its source, and any version can be selected again and edited from.

- **Real images: 4, as planned.** Remove took 11 s, Edit 35 s, and Background under 30 s. The label stayed sharp in all of them.
- **An Edit costs 8 Image Generation credits** with two reference images (28 to 36 of 50), against 6 for an ad. The other three added about 0.4 account credits, and that also covers viewing images and the test files.
- **The tree in the database:** ad → Remove → Edit, ad → Background, and Remove → Remove. Each `parentId` is the ad it was made from.
- **The repeat claim holds:** a finished effect URL answered again in 0.4 s, and Cloudinary still lists one stored result.

What differed from the plan:

- **Signing.** Cloudinary checks a URL's signature against the plain words, not the encoded ones. Encoding first answered 401 for anything with a space. The free check caught it before any real edit.
- **`multiple_true` was added to Remove.** Without it, "the white flowers" left one flower behind.
- **"Could not find" is handled** as its own reason. The docs describe that error for generative replace, and we haven't seen it on Remove.
- **An older bug was fixed:** in a long chat, hidden screen-reader labels made the whole page scroll.
- `check:jobs` now has two parts, `ads` and `versions`, which can run at the same time.
- The Background placeholder is shorter, because the first one was cut off on phones.

Not tested: a failed edit in the live chat (the database checks cover it, and `/design-system` shows the same tile), a Background with no text on a real image, an effect that takes over 90 s, a blurred safety result, and a server crash during a real effect. During the Edit test the selection moved back to the original without a click from the test. The requests looked like clicks from someone else in that window, and the next two edits were selected as designed.

One-pass prompt: "Edit, Background and Remove each save a Message with sourceAssetId and one queued Generation. Edit uses image_to_image with the ad and the product photo. The others request a signed e_gen_background_replace (with a saved seed) or e_gen_remove (multiple, remove-shadow) URL, signed on the plain words, then upload the result to generations/<id> as authenticated. complete() sets parentId and moves the selection only if it is still the source. Show a Versions row and save every pick."

## What we learned

If an image never changes, history is free: undo is just pointing at an older one, and a branch is two images with the same parent. The only thing that needs care is the pointer. Move it only if nobody else moved it first, and a slow job can never overrule the user.
