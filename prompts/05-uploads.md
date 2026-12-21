# 05 · Product photo upload (Cloudinary)

Status: done

**Request:** Connect Cloudinary using the Cloudinary skills and make the product photo upload work. Upload straight from the browser to a private place in the user's folder that our server picks and assigns. And when they press generate, check with Cloudinary that the file really is this user's image before saving the chat with it. Show photos only through signed URL's, and add a script that proves unsigned and other users' requests are refused.

## Goal

On `/`, a signed-in user picks a product photo and it uploads from the browser straight to Cloudinary, as a private (`authenticated`) file at an address our server chose inside that user's folder. When they press Generate, the server asks Cloudinary about that file, and only then saves the chat, the photo and the prompt. They land on `/chat/<id>`, where the photo shows in the conversation and the sidebar through signed URLs. `npm run check:uploads` proves that unsigned requests, changed URLs and other users' requests are refused.

## Out of scope

- Making ads. No `Generation` rows, no credits charged, no Image Generation call (the next plan).
- Photos in follow-up messages. The composer's "Add a photo" stays "coming soon", and follow-ups still answer "not connected".
- Cleaning up photos that were uploaded but never sent (the sweeper, in the failure handling plan). This plan settles their path, so the sweeper can find them.
- The results preset (`npm run setup:cloudinary`), downloads, crops and headlines.

## Decisions

- **The path is `users/<clerkUserId>/uploads/<uploadId>`**, with a random uuid from the server. It is the prefix `docs/data-model.md` §6 already uses for account deletion, and it closes the path half of the open question in §8.
- **The browser only ever sends back the `uploadId`, never a public id.** The server rebuilds the path from the session's `userId`, so another user's file can't even be named. Rejected: accepting a public id and checking its prefix, which is one forgotten check away from a leak.
- **The upload starts when the photo is picked**, not on Generate, so Generate is quick. The cost is some photos that are never sent.
- **Each upload is signed for one exact address.** Signed params: `public_id`, `asset_folder` (the account is in dynamic folder mode, checked with the Admin API), `type=authenticated`, `allowed_formats=jpg,png,webp`, `overwrite=false`, `timestamp`. Changing any of them breaks the signature. It lasts one hour (Cloudinary's rule), and `overwrite=false` means a replay can't replace the pixels.
- **No upload preset.** The skill recommends one for repeated params, but here the address changes every time and must be signed anyway, so one place (`lib/cloudinary/`) holds all of it.
- **`cloudinary` 2.12.0 is the only new dependency** (server only, needs your approval). Not `next-cloudinary`: `CldImage` makes unsigned URLs, and `CldUploadWidget` signs params the browser chose, which `AGENTS.md` forbids.
- **Config reads `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`.** `CLOUDINARY_URL` in `.env` repeats them and isn't needed. No `NEXT_PUBLIC_` value is added.
- **Signed images skip Next's image optimizer** (`unoptimized`). The optimizer would keep its own copy of private photos and serve it from `/_next/image`, outside Cloudinary's check. The server signs a few fixed sizes instead: `thumb` (`c_fill,g_auto,w_320,h_320`) and `full` (`c_limit,w_1200`), both with `f_auto,q_auto`. No AI effects, so nothing bills as AI. Sample images still go through the optimizer.
- **Default 8-character signatures** (changed while building). The plan wanted `long_url_signature` (32 characters), but this account answers 401 to them. The check script's controls caught it.
- **After Generate the chat is saved with no jobs.** Its last message gets a derived reply: "Your photo and prompt are saved. Making ads isn't connected yet." It goes away when the provider plan adds jobs. The number of concepts isn't stored, because it is the count of `Generation` rows.
- **Idempotency key.** The browser makes one uuid per draft, at the first press of Generate, and reuses it on retries. A repeat returns the saved chat.
- **A photo starts one chat only** (`Asset.publicId` is unique). A second use says "This photo is already in another chat. Add it again."
- **Title:** the prompt, cut to about 60 characters at a word boundary (data model §3).

## Context

- Skills: `cloudinary-upload`, `cloudinary-next`, `cloudinary-docs`. The installed `cloudinary-upload` (1.0.3) and `cloudinary-next` (1.2.3) are current.
- Docs: https://cloudinary.com/documentation/authentication_signatures.md, https://cloudinary.com/documentation/control_access_to_media.md, https://cloudinary.com/documentation/upload_parameters.md. SDK source of `cloudinary@2.12.0` (`lib/utils/index.js`, `lib/api_client/execute_request.js`).
- Checked against the account, read only: the credentials work; dynamic folder mode; Free plan with 25 credits; images up to 10 MB (10,485,760 bytes) and 25 megapixels; no authenticated files yet. An unsigned fetch URL returns 401 (**restricted fetch is on**). An unsigned `w_10` of a sample returns 200 (**strict transformations are off**, although `AGENTS.md` says on).
- Code: `app/(studio)/actions.ts`, `lib/data/studio.ts`, `lib/data/images.ts`, `components/studio/new-ad-form.tsx`, `components/ui/file-drop.tsx`, `components/ui/image-tile.tsx`, `scripts/check-db.ts`. `docs/data-model.md` §4 ("Send a prompt", steps 1 to 4), §6 and §8.

## Design

- **Principle:** the server names the resource and derives ownership from the session, so the browser never supplies anything that has to be trusted.
- **Data:** no migration. The rows used are `User`, `Chat`, `Asset` (`kind = upload`) and `Message` (`photoAssetId`).
- **Flow, pick a photo:**
  1. The browser checks type and size, then calls the server action `createUpload()`.
  2. `requireUserId()`, then the server makes an `uploadId` and returns `{ uploadId, url, fields }`, signed. This is a local hash, with no network call.
  3. [network call] The browser POSTs the file and `fields` to `https://api.cloudinary.com/v1_1/<cloud>/image/upload`, with a 60 s limit. Picking another photo or removing it aborts the request.
- **Flow, Generate:**
  1. `sendPrompt`: `requireUserId()`, then zod checks `uploadId` (uuid), `idempotencyKey` (uuid), prompt and concepts.
  2. [network call] `confirmUpload(userId, uploadId)` asks the Admin API for `users/<userId>/uploads/<uploadId>` as `authenticated`, with a 10 s limit. zod parses the answer: same public id, `type` authenticated, `resource_type` image, format jpg, png or webp, bytes up to 10 MB, positive size. 404 means "not found", for a file that is missing or someone else's.
  3. [transaction] `createChatWithPhoto()`: upsert `User` and refuse if `deletedAt` is set → `Chat` → `Asset` with the values Cloudinary reported → `Message` (`generate`, `photoAssetId`, key).
  4. On 23505, look for the caller's message with this key. Found: return its chat. Not found: the photo is already used. The lookup covers any 23505, because in a double click the `Asset.publicId` key trips before the `Message` key.
  5. `refresh()`, then `redirect("/chat/<id>")`.
- **Flow, show a photo:** `lib/data/studio.ts` reads by `userId`, then `lib/data/images.ts` signs the URL on the server. Signing is reachable only through rows the caller owns.
- **Invariants:** 1 (the path is built from the session, and every read filters by `userId`), 3 (key per draft), 5 (Cloudinary is asked before the transaction opens), 6 (`overwrite=false`, and rows are never updated), 9 (zod on the action and on Cloudinary's answer), 10 (own timeouts, because the SDK's never aborts). 2, 4, 7 and 8 aren't touched: nothing is charged.
- **Failure modes:**
  - The upload fails or times out: the photo stays picked, with an error and "Try again", which asks for a new address. Generate stays disabled.
  - Cloudinary refuses the file (a renamed GIF, over 25 megapixels): a plain message, and nothing is saved.
  - Cloudinary is down at Generate: "Couldn't check your photo. Try again." Nothing is saved, and the same key can be retried.
  - The server dies after the check: no rows, and the retry works. It dies after the commit: the retry returns the saved chat.
  - The user leaves after uploading: an orphan file in their folder, private, waiting for the sweeper.
- **Trade-offs:** direct upload with a server-signed address, not a proxy through our server, because Server Actions refuse bodies over 1 MB and the file would travel twice. Asking the Admin API on Generate, not trusting the upload response the browser relays, because the browser can invent it. The price is one Admin API call per new chat.

### UI

No new design image, so this keeps the current layout and tokens.

- `FileDrop` gets a `status`: `uploading` ("Uploading…" with the existing mono label style), `done` ("Ready") and `failed` (the `text-danger` error, plus "Try again" next to Replace and Remove). `/design-system` shows all three.
- Generate is disabled until the upload is done. The status line under the prompt changes from "Generating arrives with the backend." to "Add a photo to start.", "Uploading your photo…" or "Making ads isn't connected yet. This saves your chat."
- A user message with a photo shows it under the bubble as an `ImageTile` 160 px square.

## Cost

No generations. Storage and bandwidth stay far under the 25 free credits. `check:uploads` uploads a few files of under 1 KB and deletes them.

## Steps

- [x] 1. Install `cloudinary@2.12.0`, name the three variables in `.env.example`, add `lib/cloudinary/config.ts` (server only, throws if a variable is missing) and `lib/cloudinary/timeout.ts`. (check: `npm ls cloudinary` and typecheck)
- [x] 2. `lib/cloudinary/uploads.ts` (`uploadPublicId`, `signUpload`, `confirmUpload`) and `lib/cloudinary/urls.ts` (`signedImageUrl(publicId, size)`). (check: the first half of `check:uploads` passes)
- [x] 3. `createChatWithPhoto()` in `lib/data/studio.ts`, and `lib/data/images.ts` signs every id that isn't `samples/…`. (check: the second half of `check:uploads` passes)
- [x] 4. `scripts/check-uploads.ts` and `npm run check:uploads`, complete. (check: every line ✅, except strict transformations until you turn it on)
- [x] 5. The `createUpload` action and the new-chat branch of `sendPrompt`. (check: typecheck; signed-out calls are redirected)
- [x] 6. `FileDrop` states, `NewAdForm` upload, the photo in `MessageBubble`, the reply for a message with no jobs, `unoptimized` for signed URLs, and the `/design-system` states. (check: a photo goes from pick to chat in the browser)
- [x] 7. Update `docs/data-model.md` §8 (path decided), then lint, typecheck and build.

## Files

- Create: `lib/cloudinary/config.ts`, `lib/cloudinary/timeout.ts`, `lib/cloudinary/uploads.ts`, `lib/cloudinary/urls.ts`, `components/studio/use-photo-upload.ts`, `scripts/check-uploads.ts`.
- Change: `package.json`, `package-lock.json`, `.env.example`, `app/(studio)/actions.ts`, `app/(studio)/page.tsx`, `lib/data/studio.ts`, `lib/data/images.ts`, `lib/data/types.ts`, `components/studio/form-state.ts`, `components/studio/new-ad-form.tsx`, `components/studio/studio-chat.tsx`, `components/studio/chat-list-item.tsx`, `components/ui/file-drop.tsx`, `components/ui/image-tile.tsx`, `app/design-system/page.tsx`, `docs/data-model.md`, `prompts/README.md`.

## Acceptance criteria

- WHEN a user picks a JPG, PNG or WebP up to 10 MB THE APP SHALL upload it from the browser to `users/<their id>/uploads/<uuid>` as `authenticated`.
- WHEN any signed upload param is changed, or the file is another format, CLOUDINARY SHALL refuse the upload.
- WHEN a user presses Generate THE APP SHALL save the chat only after Cloudinary confirms the file at that user's path.
- WHEN the `uploadId` is unknown or belongs to another user THE APP SHALL save nothing and give the same answer for both.
- WHEN Generate is sent twice with one key THE APP SHALL save one chat and return it both times.
- WHEN a photo is requested without a valid signature for that exact file and size CLOUDINARY SHALL refuse it.

## Verification

- `npm run check:uploads`. It makes two throwaway users (`user_check_a`, `user_check_b`), uploads real files and always cleans up its own files and rows. This is the check that proves the principle:
  - **Unsigned:** A's original, a resized version, and the same file addressed as `upload` and `private` are refused. The signed URL returns 200 (the control: without it, refusals prove nothing).
  - **Changed:** A's signature on another size, on another photo and on B's photo is refused, and so is a tampered signature.
  - **Upload:** no signature, `public_id` moved to B's folder, `type` changed to `upload`, a GIF, and a stale timestamp are refused. A replay with other pixels leaves the original bytes unchanged.
  - **Other users:** B confirming A's `uploadId` gets "not found", exactly as for a random id. B starting a chat with it writes no rows. B reading A's chat gets nothing.
  - **Races:** five sends at once with one key make one chat.
  - **Account settings:** restricted fetch and strict transformations are both on.
- In the browser, signed in: pick, upload, Generate, chat with photo, sidebar thumbnail. Also Remove while uploading, a failed upload, a file over 10 MB, and a double click. Every Cloudinary image request on the page has a signature.
- Screenshots of `/` and the new chat at 1440 px and 390 px.
- `npm run check:db`, `npm run lint`, `npm run typecheck`, `npm run build`.

## Risks and open questions

- **Strict transformations had to be turned on by the user** (Cloudinary Console → Settings → Security, done 2026-12-21). Photos are protected without it, because `authenticated` files need a signature for every size. It guards public files, such as results before they are renamed.
- **A signed URL is a bearer link.** Anyone the user gives it to can open it, and it doesn't expire. Expiring links need Cloudinary's token access, a paid feature. The path in it also contains the Clerk user id.
- **Photos over 25 megapixels are refused** by the Free plan, even under 10 MB (some phones shoot 48). The error says so.
- **Nothing limits how many photos a signed-in user can upload** and never send. Worth a limit before launch.
- **The Admin API has an hourly request limit.** One call per new chat is fine for development.
- **Untested until step 2:** the exact error text Cloudinary returns for each refusal. The checks match on status codes.

## Result

Built in steps 1 to 7. A photo goes from the browser to a private address in the user's folder, Generate checks it with Cloudinary, and the chat is saved and opened. What differed from the plan:

- **Default signatures, not long ones.** The account answers 401 to `long_url_signature`.
- **The idempotency key is made when the upload finishes**, not at the first press. It belongs to the photo, so a repeat press reuses it and a new photo gets a new one.
- **`thumb` is 320 px**, not 160, so the 160 px photo in the chat is sharp on dense screens.
- **A refused file type gets its own message** ("That file isn't a JPG, PNG or WebP."), found by sending a renamed GIF.
- **Steps 1 and 2, and steps 3 to 6, share commits.** The data layer, action and form only typecheck together.

`npm run check:uploads`: all 36 checks pass. Strict transformations were off when this was built. The user turned them on afterwards, and the script then confirmed it.

Checked in Chrome: 11 MB file, renamed GIF, Remove while uploading, failed upload and "Try again", a forged `uploadId` (nothing saved), a double click (one chat), 1400 px and 390 px. Not checked: a photo over 25 megapixels, so its message is based on the documented limit, not a seen error.

One-pass prompt: "Add private product photo uploads: the server signs one exact address `users/<userId>/uploads/<uuid>`, the browser sends back only the uuid, Generate confirms it through the Admin API before one transaction saves the chat, photos show through default-length signed URLs, and check:uploads proves each refusal next to a control that must succeed."

## What we learned

Let the browser send a random id, never a path. The server builds the path from the session, so another user's file can't even be asked for. And a security test needs a control: on its first run every "refused" check passed while our own signed URLs were broken too, and only the checks that expected a 200 showed it.
