# 09 · Headline, resize and download

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Add a headline, resize and download to the preview using the Cloudinary skills. Draw the headline on the image with a text overlay instead of saving a new file. Make 4:5 a smart crop and make 16:9 a generative fill that runs once and is reused after that. Give downloads a readable file name.

## Goal

With an ad selected, a user types a headline and sees it on the ad, switches between 1:1, 4:5 and 16:9, and downloads exactly what the preview shows, as a JPG with a name like `spring-serum-launch-ad-2-4x5.jpg`. Headlines, crops and downloads are free. 16:9 costs 1 generation, once per ad, and is reused after that.

## Out of scope

- Charging credits and refusing at the limit (billing). The fill records `cost` 1, like every other job.
- HD upscale and `hd_download`.
- A choice of headline position, size, color or font. The text can't be moved by the user.
- Showing the headline on the small tiles in the chat, the variations and the versions. They stay clean.
- A sweeper. As today, a lost job is settled when someone opens its chat.

## Decisions

Answered by the user:

- **The headline is ink on a cream label**, at the top and centered, in Space Grotesk bold, because it is readable on any photo and needs no migration.
- **16:9 starts with its own button**, "Extend to 16:9", because the ratio chips also change with the arrow keys and browsing must not spend a generation.
- **Downloads are JPG**, `q_auto:best`, because ad platforms accept it. `f_auto` would save AVIF or WebP in Chrome.

Defaults:

- **4:5 changes little on today's ads.** The model makes 1024 × 1280, which already is 4:5, so the smart crop only trims an image that came back in another shape. 1:1 is where `g_auto` really picks what to keep. Both use the same smart crop.
- **Crop first, then draw.** The headline goes on after the crop or fill, so no shape cuts it.
- **One headline per version, shown on all its shapes.** It is stored on the ad and never on its fill.
- **A new version copies its source's headline** when it finishes, so refining an ad doesn't lose it. The image model only gets the clean ad, never the drawn text.
- **The fill is per version**, because each version has different pixels.
- **The server draws a headline once before saving it.** An emoji makes Cloudinary answer "Failed rendering text", and without this check the preview would be a broken image. Emoji are also refused earlier, with a clear message. ©, ® and ™ are allowed.
- **Fill job keys are made by the server:** `<asset id>:fill`, then `<failed id>:retry`. This replaces "the browser's key" in the data model. The one-fill index already stops repeats, and the retry key lets a retry find an image an earlier attempt already made.
- **Fill size is 1920 × 1080**, as agreed in `docs/data-model.md`. The whole ad is kept in the middle at 864 px wide, and AI draws both sides (about 55% of the picture).
- **File names** are `<chat title>-ad-2-4x5`, plus `-edit`, `-background` or `-remove` for a version. Accents become plain letters (`č` to `c`, `đ` to `d`), the title is cut at a word near 40 characters, and a title with no usable letters becomes `admuse`.
- **This plan is 09.** The data model calls it "plan 10", so its references are corrected.

## Context

- Skills: `cloudinary-transformations`, `cloudinary-docs`, `cloudinary-next` (1.2.3, current). `next-cloudinary` isn't installed and isn't needed: its unsigned URLs are blocked by strict transformations. To read before building: `prisma-8`, and the Next.js docs for server actions, `refresh` and route handlers.
- Docs, under https://cloudinary.com/documentation/: `image_text_layers.md`, `image_text_layer_advanced_options.md`, `image_text_layer_fonts.md`, `generative_fill.md`, `transformation_reference_b_background_gen_fill.md`, `transformation_reference_fl_flag_attachment.md`, `transformation_counts.md`.
- Facts from them:
  - Google Fonts work as `Space Grotesk@google_<size>_700`, and the weight must be a number.
  - Text wraps only with `c_fit` and a width in pixels. Without a height limit it can make the image taller, and with one it is cut with "...". `fl_text_disallow_overflow` answers 400 instead.
  - Commas, slashes, percent signs and symbols in text are encoded twice.
  - `fl_attachment:<name>` takes letters, numbers, `_`, `-`, `!` and spaces, without the extension.
  - A fill counts 50 transformations (0.05 credits), answers 423 while it is made, and the same URL serves the stored result again.
- Code read: `lib/cloudinary/`, `lib/jobs/`, `lib/actions/`, `lib/data/`, `app/(studio)/actions.ts`, `app/api/messages/`, the studio components and the check scripts.
- Already in the database since plan 04: `Asset.headline` (80 characters at most, results only), the `fill` action, `messageId` null for a fill, and the unique index `Generation_one_rendition` (one live or finished fill per image). `npx prisma migration status` is clean.
- Builds on plans 05 (signed URLs), 06 (jobs) and 07 (effects by URL, versions).

## Design

- **Principle:** derive what is cheap and store what is expensive. A headline, a crop and a download are only a signed URL. A fill is paid for once and kept.
- **Data:** no migration. The first use of `Asset.headline` and of `fill` rows.
- **What is drawn,** one chain for the preview and the download, so they always match:
  1. The base. 1:1 is `c_fill,g_auto,w_1024,h_1024` and 4:5 is `c_fill,g_auto,w_1024,h_1280`, both on the ad. 16:9 is the stored fill with no crop.
  2. The headline, if there is one: a text layer with a cream background, wrapped to a set width, then `fl_layer_apply,g_north` with a margin. The size steps down as the text gets longer, so 80 characters fit.
  3. The end. Preview: `f_auto/q_auto`. Download: `f_jpg/q_auto:best/fl_attachment:<name>`.
- **Headline flow:**
  1. `setHeadline(assetId, text)`: `requireWorkspace()`, then zod (trimmed, one line, 80 characters at most, no emoji). Empty removes it.
  2. Read the ad by id, workspace, `kind` result and not a fill.
  3. [network call] Request the 4:5 preview URL with the new text, with a timeout. A refusal or no answer saves nothing and says so.
  4. [transaction] One conditional `UPDATE Asset SET headline`, with the same filters. Then `refresh()`.
- **Fill flow:**
  1. `extendAd(assetId)`: `requireWorkspace()`, zod, then the same ownership check.
  2. [transaction] Refuse a deleted account, open the month, and insert a queued `fill` job with cost 1 and the prompt `b_gen_fill,c_pad,g_center,w_1920,h_1080`. A unique violation (23505) means there already is one, so return it and start nothing.
  3. [transaction] In `after()`, `claim()`: queued to running.
  4. [network call] Ask for the signed fill URL until it is ready, then upload the result to `generations/<job id>` as `authenticated`. This is plan 07's effect code.
  5. [transaction] `complete()`: save the image as a child of the ad. It never becomes the selected ad.
  6. The preview polls `GET /api/fills/[jobId]` every 2 s and refreshes when the status changes.
- **Invariants:**
  - **1, ownership:** the actions, the route and the reads all filter by `workspaceId`.
  - **3 and 7, run once:** the unique index allows one live or finished fill per ad, and a repeat returns that one.
  - **4 and 5:** the same compare and set moves, with no transaction across a network call.
  - **6, immutable pixels:** only `headline` changes in place.
  - **8 and 10:** the fill lives at `generations/<job id>`, and its URL names one stored result, so asking again is safe.
  - **2 is not reached yet,** because nothing is charged until billing.
- **A fill is not an ad.** `selectAsset`, `editInChat`, `setHeadline` and `extendAd` must all refuse a fill's image, which is also `kind` result.
- **Failure modes:**
  - The headline can't be drawn, or Cloudinary doesn't answer: nothing is saved and the old headline stays.
  - The server dies between drawing and saving: one unused small image in Cloudinary, and nothing else.
  - The fill is refused or takes over 90 s: the job fails with a reason. A failed job leaves the index, so "Try again" adds a new one, which first looks for an image the earlier attempt made.
  - The server dies during a fill: the poll settles it after 120 s with `recover()`. Trying again asks for the same URL, so an image Cloudinary already made is reused.
- **Trade-offs:** asking for the fill in the preview's own URL would need no job, but `f_auto`, a width or a new headline would each run the AI again and bill again. Storing it costs a job row and a short wait, once.

### Screens

- **Preview:** the image shows the chosen shape with its headline. The CSS crop is removed for real images.
- **Headline field**, under the versions: the `Input` with a visible mono label "HEADLINE", a counter (`12/80`), and a `secondary` "Save" button that is on only when the text changed. While saving, the button shows loading. Errors show under the field. Clearing the text and saving removes the headline. It starts over when another ad is picked.
- **Resize:** the three chips as today. The note under 1:1 and 4:5 stays "Crops are free. Download keeps this shape."
- **16:9, before a fill:** the ad sits whole in the middle of a sand 16:9 box, with "Extends the image with AI · 1 generation, once per ad." and the button "Extend to 16:9". Download is off, because there is no such image yet.
- **16:9, being made:** a large live tile in 16:9. The user can go back to other shapes meanwhile.
- **16:9, failed:** the reason and "Try again".
- **16:9, done:** the stored image. Picking 16:9 again is instant and shows no cost.
- **Download** is the yellow action, as today, and saves the shape and headline on screen.
- **Phones:** the same order in one column. The field and Save share a row.
- **`/design-system`** shows the headline field and the three 16:9 states.
- **Sample chats** (dev only) use local files, so they keep the CSS crop, show no headline and download without a new name.
- **Tokens:** no new ones. The label needs the cream and ink hex values inside a URL, where CSS variables don't work, so they sit in one commented constant in `lib/cloudinary/ad-image.ts`.

## Cost

- Headline, crop and download: 0 generations, and about 1 Cloudinary transformation for each new picture (0.001 credits).
- 16:9: 1 generation, recorded and not charged yet.
- **Tests make 2 real fills,** about 0.1 of the account's 25 monthly credits, and no Image Generation credits. Existing ads are used, so no new ad is made.

## Steps

- [x] 1. `lib/cloudinary/ad-image.ts`: the shapes, the headline layer, the file name and the signed preview and download URLs. (check: a new free `npm run check:formats` on a stand-in image: the right size for each shape, 80 wide letters don't make the image larger, `50% off, today/tonight? Čaj & đus` draws, an emoji is refused, a changed URL answers 401, and `Content-Disposition` has the name and `.jpg`)
- [x] 2. `setHeadline` in `lib/data/` and `app/(studio)/actions.ts`, and `complete()` copies the headline to a new version. (check: `check:jobs -- versions`)
- [x] 3. The fill job: `lib/actions/fill.ts`, `queueFill` in `transitions.ts`, `run.ts`, and `effects.ts` taking any AI transformation. The four functions refuse a fill's image. (check: a new part, `check:jobs -- fills`)
- [x] 4. `getChat` returns each ad's shapes, headline and fill, plus `GET /api/fills/[jobId]` and the poll. (check: typecheck, and another user's job answers 404)
- [x] 5. The preview: the headline field, real shapes, the 16:9 states and Download. Also `/design-system`. (check: screenshots at 1440 px and 390 px)
- [x] 6. The 2 real fills, one of them on an ad with a headline. (check: the images, the rows and the credits)
- [x] 7. Update `docs/data-model.md`, then run every check, lint, typecheck and build.

## Files

- Create: `lib/cloudinary/ad-image.ts`, `lib/actions/fill.ts`, `app/api/fills/[jobId]/route.ts`, `components/studio/headline-form.tsx`, `scripts/check-formats.ts`.
- Change: `lib/cloudinary/effects.ts`, `lib/jobs/run.ts`, `lib/jobs/transitions.ts`, `lib/data/studio.ts`, `lib/data/images.ts`, `lib/data/types.ts`, `app/(studio)/actions.ts`, `app/(studio)/chat/[chatId]/page.tsx`, `components/studio/preview-panel.tsx`, `components/studio/studio-chat.tsx`, `components/studio/use-live-ads.ts`, `components/studio/form-state.ts`, `app/design-system/studio-demos.tsx`, `scripts/check-jobs.ts`, `package.json` (one script, no dependency), `docs/data-model.md`, `prompts/README.md`.

## Acceptance criteria

- WHEN a user saves a headline THE APP SHALL show it on every shape of that ad and keep it after a reload, without a new `Asset` row or stored file.
- WHEN a headline can't be drawn THE APP SHALL say so and keep the old one.
- WHEN a user edits an ad that has a headline THE APP SHALL give the new version the same headline.
- WHEN a user picks 1:1 or 4:5 THE APP SHALL show a smart crop at that exact shape and record no job.
- WHEN a user picks 16:9 for the first time THE APP SHALL show the cost and start nothing until "Extend to 16:9" is pressed.
- WHEN "Extend to 16:9" is pressed more than once, or by two teammates, THE APP SHALL make one job and one image.
- WHEN a fill exists THE APP SHALL show it for 16:9 with any headline, and start no AI work.
- WHEN a fill finishes THE APP SHALL keep the same ad selected.
- WHEN a user downloads THE APP SHALL save a JPG of the shape and headline on screen, with the readable name.
- WHEN a user names another workspace's ad or a fill's image THE APP SHALL refuse it as not found and write nothing.

## Verification

- **The principle:** `npm run check:jobs -- fills`, free, with stand-in images. Five presses at once make one job. Pressing after success makes none. A failed fill can be tried again, and the new job takes over an image the first one left. A crash is recovered. User B and another team can't extend, poll or set a headline.
- **The reuse claim:** after a real fill, change the headline twice, reload and download. Cloudinary must still list one fill result for that ad, and the image URLs in the page must not contain `gen_fill`.
- `npm run check:formats`, `check:db`, `check:uploads`, `check:provider` and `check:jobs`.
- In the browser: download all three shapes, and check each file's name, type and pixel size.
- Screenshots at 1440 px and 390 px: no headline, a short one, an 80 character one, each shape, and the 16:9 states.
- `npm run lint`, `npm run typecheck` and `npm run build`. `npx prisma migration status` stays clean.

## Risks and open questions

- **Fill quality on our ads is unknown** until step 6. Over half of the picture is new. If it looks poor, stop and ask before trying a prompt or another size.
- **Signing text that is encoded twice** is untested on this account. Plan 07 found that signatures are checked against the plain words, so step 1 tests this first.
- **The label can cover a product that reaches the top of the picture.** The position is fixed in this plan.
- **Space Grotesk has no Cyrillic, Greek or Asian letters.** Step 1 shows what Cloudinary does with them. If it draws empty boxes instead of refusing, those letters get refused with a message.
- **There is no spending limit until billing,** as in plans 06 and 07.

## Result

Built in steps 1 to 7. A headline, real crops, one stored 16:9 per ad version, and JPG downloads with readable names all work in the preview.

- **Real fills: 2, as planned.** They took 13 s and 14 s, and both blend in well. A fast double press on the button made one job.
- **The reuse claim holds.** After several headline changes, a reload and a download, Cloudinary lists one `gen_fill` result per ad, and the page has no AI URL in it.
- **Downloads** were checked for both ads in all three shapes: JPG, 1024 × 1024, 1024 × 1280 and 1920 × 1080, for example `headphones-around-the-neck-of-gen-z-ad-1-16x9.jpg`.
- The account stands at 2.46 of 25 credits.

What differed from the plan:

- **Cloudinary does not refuse text it can't draw.** The docs say an emoji fails with "Failed rendering text". On this account it answered 200 with a box, and so did Cyrillic, Chinese and Arabic. So `lib/actions/headline.ts` only allows characters we saw the font draw. The test draw before saving stays, for other refusals and outages.
- **A word wider than the label disappears without an error.** The text size now follows the longest word (40 px at least), and a word that still can't fit is refused.
- **The label's padding is a cream border** on the text layer. A background alone filled the whole wrap width, with no padding.

Not tested: a fill that takes over 90 s, a real server crash during a fill (the database checks cover it with stand-ins), a blurred safety result, and a real edit of an ad with a headline (checked with stand-ins).

**Follow-up (asked for after close-out): the headline moved under the photo.** The label covered a person's head. Now the photo is smart cropped to the space above a cream band, and the text sits in the band, so it never covers the photo. The band is part of the image, and each shape keeps its exact size. The band's height comes from the text (two lines at most where the size allows), so a headline makes the photo a little shorter. The label, its border and its position described above no longer exist.

One-pass prompt: "Draw `Asset.headline` with a signed `l_text` layer in a cream band under the photo, inside the shape (sign the text encoded once, send it encoded twice), allow only characters Space Grotesk has, and size it by its longest word. 1:1 and 4:5 are `c_fill,g_auto`. 16:9 is one `fill` job per ad, keyed `<asset id>:fill`, stored at `generations/<id>` and never selected. Download is the same URL with `f_jpg/q_auto:best/fl_attachment:<name>`."

## What we learned

Decide what to store by what it costs to make again. Text and crops are cheap, so they are only a URL and changing them is instant. The fill is expensive, so it is made once and everything cheap is drawn on top of it. And "200 OK" only says a picture came back, not that it is the right one, so look at the picture.
