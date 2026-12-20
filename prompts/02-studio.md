# 02 · Studio (sample data)

Status: done

**Request:** @prompt-assets/admuse-studio.png Build the studio from the attached design. Using only our design system components. Include that chat sidebar with new chat, a conversation with variations, the preview, resize and download, and how an ad looks like while waiting, generating, done or failed. The design shows one page, so build an empty state with product upload and prompt box from the same components and show me what you choose. Use sample data with a small data layer for now so we can swap in real database layer later without touching the components. And make it work on phones.

The image is `prompt-assets/admuse-studio.png` (1448 × 1086, about 1:1 for a 1440 px screen).

## Goal

A visitor opens `/` and sees the studio from the design: the chat sidebar (New chat, recent chats with thumbnails), a conversation with its variations, and the preview with Edit, Resize and Download. Each sample chat shows one ad state, so waiting, generating, done and failed can all be seen. `/` with no chat is the empty state: upload a product photo, describe the ad, Generate. Everything reads from `lib/data/`, whose functions have the shapes the Prisma layer will have, so swapping in the database changes only `lib/data/` and `lib/auth.ts`. It works at 390 px.

## Out of scope

- Database, Clerk, Cloudinary, jobs, credits and billing. No generation happens.
- Persisting anything: picking a variation and resizing are client state for now.
- Rename and delete chat (the "…" menu), notifications, the account menu, the pricing page.
- Headlines on the ad (the Edit flow beyond focusing the prompt box).
- Real signed crop URLs and the paid 16:9 generative fill. Resize is a CSS crop of the placeholder for now.

## Decisions

- Photos are **Unsplash placeholders** (user's choice), each marked `// PLACEHOLDER` in one file, `lib/data/sample-photos.ts`. The host is already allowed in `next.config.ts`. Any photo with a real brand's label is rejected, as in plan 01.
- Phones get **stack + chats drawer** (user's choice): a "Chats" button opens the sidebar as a full-height sheet (native `<dialog>`), and the chat screen stacks the preview on top, then the conversation, with the prompt box pinned to the bottom.
- Generate, Send and Upload **validate for real, then answer "not connected"** (user's choice). The prompt is checked (1 to 500 characters) in a server action with zod, the photo is checked in the browser (JPG, PNG or WebP, up to 10 MB), and the data layer returns `{ ok: false, error: "not_connected" }`, shown inline as "Generation isn't connected yet." No fake results, per the "no fake image provider" rule.
- **Add `zod`, pinned to one exact version.** Invariant 9 needs it for the server action, and it's the first boundary in the app. This is a new dependency, so it needs your approval with this plan.
- **Routes.** The studio lives at the root (user's choice). `/` is the empty state (a new chat), and `/chat/[chatId]` is a chat. Both sit in the route group `app/(studio)/`, which shares the header and sidebar layout and adds nothing to the URL. `app/page.tsx` (the create-next-app page) is deleted, because `app/(studio)/page.tsx` now serves `/`. "New chat" and the header's Studio link point at `/`. The chat route has a `chat/` prefix so a chat id can never collide with `/pricing`, `/sign-in`, `/sign-up` or `/design-system`.
- **Auth stub.** `lib/auth.ts` exports `requireUserId()`, which for now returns the sample user's id after `await connection()`. Pages, layouts and the action call it on their first line, exactly as they will with Clerk. When Clerk lands only this function's body changes. The app has no sign in until then, so it must not be deployed. Default, because it keeps every call site final.
- **Data layer shape.** `lib/data/studio.ts` exports `listChats(userId)`, `getChat(userId, chatId)` (returns `null` when missing or not yours, so the page shows 404), `getUsage(userId)` and `startGeneration(userId, input)`. They return view types from `lib/data/types.ts`, never rows. Today they read `lib/data/sample.ts`; later they query Prisma. Components only take those types as props, and never import `lib/data`.
- **Ownership is modeled in the sample.** Every sample row has an `ownerId`, the functions filter by it, and one chat belongs to another user, so `/chat/<their chat>` gives 404. That keeps invariant 1 honest before the database exists.
- **Sample chats and their states** (the sidebar from the design, one state each):

  | Chat | Latest generation | Shows |
  |---|---|---|
  | Perfume Campaign | succeeded, 3 variations | the design exactly |
  | Sneaker Launch | running, 2 variations | generating |
  | Headphone Ad | queued, 2 variations | waiting |
  | Skincare Product | failed, 2 variations, refunded | failed |
  | Coffee Brand | succeeded, 2 variations | done, a second example |

- **The credits pill** shows `limit − used` from `getUsage` (sample: Pro, 200 a month, 12 used, so "188 CREDITS"). The design's "240" doesn't fit our Pro limit of 200, so we don't copy it. The bell has no badge, because there is no notification source.
- **The "…" button on each chat** renders disabled with the label "Chat options (coming soon)". Rename and delete need the database.
- **Picking a variation** is client state started from `chat.selectedAssetId`. The container takes an `onSelect` callback, so the database version only adds a server action call there (invariant 6 keeps `selectedAssetId` as cheap presentation data).
- **Resize** is a `ChipGroup` (1:1, 4:5, 16:9) that changes the preview's aspect ratio with a CSS crop. Under 16:9 a note says "16:9 extends the image with AI · 1 generation", because that's what it will cost. Default, until signed crop URLs exist.
- **Download** is a link to the selected image (`buttonClasses({ variant: "action" })`). The placeholder is on another host, so it opens in a new tab instead of saving. With Cloudinary it becomes a signed URL with `fl_attachment`.
- **Times** are formatted on the server in UTC ("10:24" today, "Oct 26" before), after `connection()`. Default, until we know the user's time zone.
- **Composer action pills** (Generate, Edit, Resize, New chat, under the prompt box): Generate submits. Edit switches the prompt's placeholder to "Describe your edit…" and marks the pill pressed. Resize opens the resize chips in the preview and scrolls to them. New chat links to `/`.
- **No sample error toggle in the UI.** A sample chat id `sample-broken` makes `getChat` throw, so the error state can be checked by URL.

## Context

- Read: `AGENTS.md`, `prompts/01-design-system.md`, `prompts/TEMPLATE.md`, `app/globals.css`, every file in `components/ui/`, `app/layout.tsx`, `app/page.tsx`, `next.config.ts`, `app/design-system/placeholders.ts`, `package.json` (Next 16.5.3, React 19.3.1, Tailwind 4.3.3, lucide-react 1.94.0, no zod).
- Next docs: `node_modules/next/dist/docs/app/getting-started/layouts-and-pages.md` (`params` is a Promise), `.../getting-started/caching.md` (runtime data inside `<Suspense>`, `connection()`), `.../api-reference/file-conventions/dynamic-routes.md` (with Cache Components and no `generateStaticParams`, param access goes inside Suspense), `.../getting-started/mutating-data.md` (server actions and `useActionState`), `.../api-reference/file-conventions/{loading,error,not-found}.md`.
- Design: `prompt-assets/admuse-studio.png`.
- Builds on plan 01 (tokens and primitives).

## Design

- **Principle:** a narrow data boundary. Components take plain view types as props, and only `lib/data/` knows where the data lives, so the sample source can be swapped for Prisma without touching a component.
- **Data:** none in Postgres. In code, `lib/data/types.ts` defines:
  - `ChatSummary { id, title, thumbnailUrl: string | null, updatedAt: Date }`
  - `Chat { id, title, selectedAssetId: string | null, messages: Message[] }`
  - `Message { id, role: "user" | "assistant", text, createdAt: Date, generation: Generation | null }`
  - `Generation { id, status: "queued" | "running" | "succeeded" | "failed", variations: number, assets: Asset[], refunded: boolean }`
  - `Asset { id, url, alt, width, height }`
  - `Usage { plan: "free" | "pro", used, limit }`
  - `StartResult = { ok: true, chatId } | { ok: false, error: "not_connected" | "invalid" }`

  These follow the names AGENTS.md already uses (`Chat.selectedAssetId`, `Generation`, `Asset`). The real model is designed later in `docs/data-model.md`, and these types may change then, inside `lib/data/` only.
- **Flow:**
  1. `GET /chat/[chatId]` → `app/(studio)/layout.tsx`: `requireUserId()` → `<Suspense>` → `getUsage(userId)` for the header and `listChats(userId)` for the sidebar.
  2. Page: `requireUserId()` → `<Suspense fallback={<ChatSkeleton/>}>` → `await params` → `getChat(userId, chatId)` → `null` gives `notFound()`, otherwise `<StudioChat chat={…} />` (client: selection, ratio, composer mode).
  3. Submit → server action `sendPrompt(prev, formData)`: `requireUserId()` → zod parse `{ chatId?: string, prompt: string 1–500, mode: "generate" | "edit" }` → `startGeneration(userId, input)` → returns `not_connected` → the form shows it inline.
  No transaction and no network call happen in this plan.
- **Invariants:** 1 (ownership) is kept in the sample layer: every function takes `userId` and filters by `ownerId`, and not yours looks like not found. 9 (validate at every boundary) holds for the one boundary added, the server action. 6 holds in shape: picking a variation only changes `selectedAssetId`. The others don't apply yet.
- **Failure modes:** `getChat` throws → `app/(studio)/chat/[chatId]/error.tsx` shows "Couldn't load this chat" with Try again (`reset`). Unknown or foreign chat → 404 inside the studio frame. A placeholder photo fails → the tile shows its alt text on mint. Prompt too long or empty → inline error, nothing sent. Wrong file type or too big → inline error under the drop zone, before submit.
- **Trade-offs:** we chose plain async functions in `lib/data/` over a repository interface with two implementations (sample and Prisma). The interface would allow switching at runtime, but nothing needs that, and the sample goes away when the database lands. The functions' signatures are the contract.

### Layout at 1440 px (matching the image)

- Page padding 24px, gap 16px. `TopNav` with Studio active. Below it a three column grid, `grid-cols-[minmax(0,310px)_minmax(0,1.15fr)_minmax(0,1fr)]`, filling the rest of the viewport (`h-[calc(100dvh-…)]`), each column a `CornerFrame` around a `rounded-lg border border-line` box that scrolls inside.
- **Sidebar:** `Button variant="ghost"` "New chat" (Plus icon), full width. "RECENT" (mono, muted), a `line` divider, then `ChatListItem`s: 64px `ImageTile` thumbnail, title (Inter 500, 16), time (mono 14, muted), and a plain "…" icon button. The current chat has a mint background, `rounded-md`. Dividers between rows. A horizontal `Barcode` at the bottom.
- **Conversation:** an eyebrow `Pill` "AI product ad generator" with a bolt. `MessageBubble`s: a 40px round avatar (mint with `User` icon for the user, the logo mark for AdMuse), a `rounded-lg border border-line` bubble, text Inter 16, and the time in mono 12 at the bottom right. A generation renders as a row of `AdTile`s under its message (selected one has the glow). Pinned at the bottom: the composer (`Input shape="pill"`, Plus on the left, Send on the right) and the action pills: Generate (`action`, Sparkles), Edit (`secondary`, Pencil), Resize (`secondary`, Crop), New chat (`secondary`, Plus).
- **Preview:** the selected ad large (`rounded-lg`), a vertical `Barcode` on its right edge, the generation's thumbnails below, then Edit (`secondary`), Resize (`secondary`) and Download (`action`, Download icon). Resize reveals the `ChipGroup` and the 16:9 note.

### The four ad states (`AdTile`, `components/studio/ad-tile.tsx`)

| Status | Look | Text |
|---|---|---|
| queued | sand fill, 1.5px dashed `line` border, `Clock` icon | "WAITING" (mono xs) |
| running | mint fill with a teal shimmer sweep (new `--animate-shimmer`, off under reduced motion), `Sparkles` icon | "GENERATING" and "about 30 s" |
| succeeded | `ImageTile`, as a button; selected adds `shadow-glow` | alt text from the asset |
| failed | cream, `line` border, `TriangleAlert` in danger | "FAILED"; the assistant message says "That didn't work. Your credit was refunded." with a secondary Retry button (goes to the same not connected action) |

A generation with N variations and no assets yet shows N tiles of its status. The preview shows the same state large when there's no finished image. `/design-system` gets a **Studio** section showing all four tiles, a sidebar row in both states, both message bubbles and the empty sidebar.

### Empty state (`/`)

```
┌ sidebar ┐ ┌──────────── conversation ────────────┐ ┌──── preview ────┐
│ NEW CHAT│ │ ⚡ AI PRODUCT AD GENERATOR             │ │ ┌ ─ ─ ─ ─ ─ ─ ┐ │
│ RECENT  │ │                                        │ │   [image icon]  │
│ ▢ Perf… │ │  Start a new ad.          (display h2) │ │ │ Your ad shows │ │
│ ▢ Snea… │ │  Add a product photo, say what you     │ │   up here.      │
│ ▢ Head… │ │  want, and get up to 4 versions.       │ │ └ ─ ─ ─ ─ ─ ─ ┘ │
│         │ │ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐  │ │ EDIT RESIZE ⤓   │
│         │ │   ⤒ Drop a product photo or browse    │ │ (all disabled)  │
│         │ │ │ JPG, PNG or WebP · up to 10 MB    │  │ │                 │
│         │ │ └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘  │ │                 │
│         │ │ ┌──────────────────────────────────┐   │ │                 │
│         │ │ │ Describe the ad you want…        │   │ │                 │
│         │ │ │                           0 / 500│   │ │                 │
│         │ │ └──────────────────────────────────┘   │ │                 │
│         │ │ [✦ GENERATE]                           │ │                 │
└─────────┘ └────────────────────────────────────────┘ └─────────────────┘
```

After a photo is picked, the drop zone becomes a 96px `ImageTile` of it with the file name and a "Replace" link. On phone the preview column is hidden in the empty state.

### Tablet and phone (derived)

- **md to lg (768–1023 px):** the sidebar moves into the drawer. Conversation and preview sit side by side, at 1fr 1fr.
- **Below md (390 px):** `TopNav` already has its two row phone layout. Under it, a row with "Chats" (`secondary` sm, `PanelLeft` icon) and "New chat" (`ghost` sm). The chat page stacks the preview (thumbnails in a row, then Edit, Resize, Download), then the conversation, with the composer `sticky bottom-0` on cream and the action pills in one row that scrolls sideways. Variation tiles are 3 per row. Every grid item gets `min-w-0`, and the page has no sideways scroll.
- **The drawer** (`Sheet`) is a native `<dialog>` opened with `showModal()`: it slides in from the left, 85 vw, max 360px, with a Close icon button, and it closes on Esc, on backdrop click and on navigating to a chat.

### New primitives and tokens (each goes on `/design-system` with its states)

| Primitive | Why | States |
|---|---|---|
| `Textarea` (`components/ui/textarea.tsx`) | the empty state's prompt box. Same look as `Input`, plus a live "n / 500" counter | hover, focus, error, disabled, over the limit (counter in danger) |
| `FileDrop` (`components/ui/file-drop.tsx`) | the product upload. A `<label>` around a visually hidden file input, with drag and drop | default, drag over (mint), chosen (shows the photo), error, disabled |
| `Sheet` (`components/ui/sheet.tsx`) | the phone chats drawer, built on `<dialog>` | open, closed |
| `Input` gains `shape="pill"` | the composer is a 48px pill. A `className` can't override the radius (no tailwind-merge), so it's a prop | as Input |
| `IconButton` gains `variant="plain"` | the borderless 32px "…" button | hover (sand), focus, disabled |

Proposed token: `--animate-shimmer` (`shimmer 1.6s linear infinite`, a translate from −100% to 100%) with its `@keyframes`, in `app/globals.css`. No other new tokens: everything else maps to plan 01's.

Studio composites live in `components/studio/` (`chat-sidebar`, `chat-list-item`, `message-bubble`, `ad-tile`, `variation-grid`, `preview-panel`, `composer`, `new-ad-form`, `studio-chat`, `studio-shell`), and they use only `components/ui/` and tokens.

## Cost

0 generations, 0 Cloudinary credits. Nothing calls a provider.

## Steps

- [x] 1. Add `zod` at an exact version. (check: `npm ls zod` shows one version, typecheck passes)
- [x] 2. Data layer: `lib/data/types.ts`, `lib/data/sample-photos.ts` (Unsplash, `// PLACEHOLDER`), `lib/data/sample.ts`, `lib/data/studio.ts`, and `lib/auth.ts` with the stub `requireUserId()`. (check: typecheck; a throwaway `npx tsx` script shows `getChat(sampleUser, otherUsersChat)` is `null`)
- [x] 3. Primitives: `Textarea`, `FileDrop`, `Sheet`, `Input shape="pill"`, `IconButton variant="plain"`, the shimmer token. Add them to `/design-system` with their states. (check: lint, typecheck, and they render in dev)
- [x] 4. Studio composites in `components/studio/`, plus the Studio section on `/design-system` showing the four ad states. (check: lint, typecheck, renders in dev)
- [x] 5. Routes: `app/(studio)/layout.tsx` (header + sidebar), `app/(studio)/page.tsx` (empty state at `/`), `app/(studio)/chat/[chatId]/page.tsx` with its `loading.tsx`, `error.tsx` and `not-found.tsx`, the `sendPrompt` server action in `app/(studio)/actions.ts`, and delete `app/page.tsx`. (check: `/` shows the empty state, every sample chat opens at `/chat/<id>`, `/chat/sample-broken` shows the error, the other user's chat is 404, `/design-system` still renders, and `npm run build` passes with no blocking-route insight)
- [x] 6. Phone and tablet: drawer, stacking, sticky composer. (check: no sideways scroll at 390 px, the drawer opens, closes and moves focus correctly)
- [x] 7. Compare loop at 1440 and 390 against the design, fix, repeat until only the accepted differences remain. (check: final screenshots in the report)

## Files

- Create: `lib/auth.ts`, `lib/data/{types,sample,sample-photos,studio}.ts`, `components/ui/{textarea,file-drop,sheet}.tsx`, `components/studio/{studio-shell,chat-sidebar,chat-list-item,message-bubble,ad-tile,variation-grid,preview-panel,composer,new-ad-form,studio-chat}.tsx`, `app/(studio)/{layout,page}.tsx`, `app/(studio)/actions.ts`, `app/(studio)/chat/[chatId]/{page,loading,error,not-found}.tsx`, `app/design-system/studio-demos.tsx`.
- Change: `components/ui/input.tsx` (shape), `components/ui/icon-button.tsx` (plain), `app/globals.css` (shimmer), `app/design-system/page.tsx` (new sections), `package.json` (+ lock, zod), `prompts/README.md`.
- Delete: `app/page.tsx` (replaced by `app/(studio)/page.tsx`).

## Acceptance criteria

- WHEN a visitor opens `/chat/<perfume chat>` at 1440 px THE APP SHALL show the three panels as in the design, with the first variation selected in the conversation and the preview.
- WHEN a visitor clicks a variation, in the conversation or under the preview, THE APP SHALL show it in the preview and move the glow to it in both places.
- WHEN a visitor picks 1:1, 4:5 or 16:9 THE APP SHALL crop the preview to that ratio, and 16:9 SHALL show the one generation note.
- WHEN a chat's latest generation is queued, running or failed THE APP SHALL show that many tiles in the matching look, and the preview SHALL show the same state large.
- WHEN a visitor opens `/` THE APP SHALL show the empty state, and Generate SHALL be disabled until there is a photo and a prompt.
- WHEN a visitor submits a prompt over 500 characters or a file that isn't JPG, PNG or WebP up to 10 MB THE APP SHALL show an inline error and send nothing.
- WHEN a visitor submits a valid prompt THE APP SHALL show "Generation isn't connected yet." and change no data.
- WHEN a visitor opens a chat that isn't theirs or doesn't exist THE APP SHALL show 404.
- WHEN the screen is 390 px wide THE APP SHALL have no sideways page scroll, open the chats in a drawer, and keep the prompt box at the bottom.
- WHEN anyone greps `components/` and `app/` (outside `globals.css`) for hex colors, `rgb(`, `font-family` or `rounded-[` THE APP SHALL have none, and no file in `components/` SHALL import `lib/data/studio`.

## Verification

- `npm run lint`, `npm run typecheck`, `npm run build`.
- `grep -rnE "#[0-9a-fA-F]{3,6}\b|rgb\(|font-family|rounded-\[" components app --include=*.tsx` prints nothing, and `grep -rn "lib/data/studio" components` prints nothing.
- `curl -s -o /dev/null -w "%{http_code}"` on the other user's chat prints `404`, and on `/chat/sample-broken` the page shows the error state.
- Screenshots at 1440 × 1086 and 390 wide for: the perfume chat, each other state, the empty state with and without a photo, the validation errors, and the open drawer. Each is compared with the design and the differences listed.
- **Principle check:** change `lib/data/studio.ts` so `listChats` returns `[]` and `getChat` returns a chat built inline. The studio shows the empty sidebar and that chat, and `git diff --stat` shows no file under `components/` changed. Then revert.

## Risks and open questions

- The sample photos only look similar to the design's (no matching perfume set, so the three variations are three different photos).
- Space Grotesk differs from the drawn display face, as accepted in plan 01.
- The design's "240 CREDITS" becomes "188", from the real plan limits.
- `<dialog>` with `showModal()` needs no dependency and handles focus and Esc, but its slide-in animation uses `@starting-style`, which older Safari skips (it just appears).
- The auth stub means there is no sign in. The app must not be deployed until Clerk replaces `requireUserId()`.

## Result

Shipped as planned. The studio lives at `/` (empty state) and `/chat/[chatId]`, built from `components/ui/` and `components/studio/`. All data comes through `lib/data/studio.ts`, which reads the sample. Five sample chats show done, generating, waiting, failed and a second done ad. `/design-system` has the new primitives and a Studio section with every ad state.

Differences from the plan:
- **Not found is HTTP 200, not 404.** Under Cache Components the studio frame streams first, and a `notFound()` after streaming starts keeps status 200, renders the not-found UI and adds `<meta name="robots" content="noindex">` (documented in `not-found.md`). The other user's chat and a missing chat produce identical pages, so invariant 1's "look the same" holds. A real 404 status would need the ownership check before any streaming, which means giving up the static frame.
- **`error.tsx` gets `retry`, not `reset`,** in Next 16.
- **The layout can't `await requireUserId()` on its first line.** Under Cache Components, an await at the top of a layout with no Suspense above it blocks the route. The layout stays synchronous, and each async part (header, sidebar, drawer) calls `requireUserId()` first, behind its own Suspense. Pages are wrapped by `loading.tsx`, so they keep it on the first line.
- **A placeholder photo showed a brand.** At full size, plan 01's perfume photo (`1458538977777`) shows a "Miss Dior" label. It was replaced here and on `/design-system` by `1622618991746`, which has no label.
- **The sidebar column starts at `xl` (1280 px).** Three columns were cramped at 1024, so the Chats drawer is used below 1280. The fixed-height layout, with columns that scroll on their own, starts at `lg`.
- **Grid rows have to be pinned.** Both studio grids need `lg:grid-rows-[minmax(0,1fr)]`. Without it the implicit row grows to its content and the page scrolls instead of the columns.
- **`TopNav` switches to its desktop layout at `lg`, not `md`.** At 768 px the desktop layout needed about 950 px and the page scrolled sideways. This is plan 01's component.
- **Ad tiles hide their words when narrow,** using container queries (`@container`, `@max-[6.5rem]:hidden`). The icon stays, and `aria-label` still names the state.
- **The composer pills use `size="sm"`,** so all four fit on one row as in the design.
- **The principle check caught a bug.** A 4-variation generation wrapped the preview thumbnails onto a second row, so the preview grid now goes to 4 columns.
- **Real 404s weren't checked with curl.** See the first point. The ownership check compared the rendered pages instead.

Placeholder photos (Unsplash, in `lib/data/sample-photos.ts`): perfume `1622618991746`, amber bottle `1588405748880`, lily `1674784708699`, sneakers `1560769629`, headphones `1505740420928`, serum `1617897903246`, coffee `1514432324607` and `1509042239860`. Rejected for showing brands: Chanel, Versace, Prada, YSL, Dior, D&G, Nike, Puma, Vans and Curology shots, plus the old perfume.

Known differences from the design: the photos are placeholders (the design's three green Lumière variations become three different photos), Space Grotesk and Inter stand in for the drawn faces, the credits pill reads 188 (Pro limit 200, 12 used), the composer pills are one size smaller, and the header border is `line`, not ink (plan 01's `TopNav`).

Follow-up, outside this plan: `/design-system` scrolls sideways at 1024 px because of plan 01's hero image and anchor links (1145 px wide). Plan 01 checked only 1440 and 390.

Follow-up (requested after close-out, from two new reference images): the empty state became "What are we making today?" with a compact drop zone, three "Try" suggestion chips that fill the prompt, and the prompt box, counter, a Concepts picker (2, 3, 4) and "Generate N concepts" pushed to the bottom. The empty preview became a soft panel with the logo mark, "Your ad shows up here." and "Pick a concept to resize and download it.", and no buttons. `Usage` gained `maxVariations` (2 Free, 4 Pro), so the form disables counts above the plan. The action validates `variations` with zod, and `startGeneration` refuses counts above the plan (`over_plan`). `FileDrop` became a compact row, and its hint is now plain text.

One-pass prompt: "Build the studio at / and /chat/[id] from plan 02: sample data behind lib/data/studio.ts, Unsplash placeholders checked at full size for brands, async parts of the layout each behind Suspense, pinned grid rows at lg, sidebar column from xl, error.tsx uses retry, and expect not-found to stream as 200 + noindex."

## What we learned

A data boundary is only proven when you swap the source. Changing just `lib/data/studio.ts` restyled nothing and broke nothing, and it found a layout bug that the sample data never triggered. Under Cache Components, the static frame streams first, so HTTP status is fixed before your data loads. Design "not found" as a page state, not a status code.
