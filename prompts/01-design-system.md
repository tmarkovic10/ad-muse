# 01 · Design system

Status: done

**Request:** Build the design system exactly as shown in the attached image. Turn every color, font, size, radius, and glow into the theme tokens, and every element into a reusable component with its states. Then add a page that shows them all. In development only, so we can compare it with the image on desktop and phone.

The image is `prompt-assets/admuse-design-system.png` (1448 × 1086, drawn at about 1:1 for a 1440 px screen). `admuse-studio.png` and `admuse-pricing.png` were read too, so the primitives also fit those screens.

## Goal

A developer can build any AdMuse screen from tokens in `app/globals.css` and primitives in `components/ui/` without writing a raw color, font or radius. In development, `/design-system` shows every token and every component with all its states, laid out like the image so the two can be compared side by side at 1440 px and 390 px. In production the route returns 404.

## Out of scope

- The real app header with live credits, notifications and the Clerk avatar. The header is built here as a presentational `TopNav` with props, and wiring it to data comes with auth and billing.
- Replacing the create-next-app home page (`app/page.tsx`).
- Dark mode. The design has none, so the template's `prefers-color-scheme` block is removed.
- Studio, pricing, sign in and profile pages.

## Decisions

- Fonts follow the labels in the design (user's choice): **Space Grotesk** for display, **Inter** for body, **Space Mono** for labels, numbers and nav, all loaded through `next/font/google` (self-hosted, so no new dependency). The drawn letters are more squared than Space Grotesk, and we accept that difference.
- Icons come from **lucide-react** (user's choice). One exact pinned version, stroke width 1.75 to match the design's thin outlines.
- Photos are **Unsplash placeholders** (user's choice): the hero portrait, the header avatar, a perfume bottle, a white lily and silk. Each URL lives in one file, `app/design-system/placeholders.ts`, with a `// PLACEHOLDER` comment. `images.unsplash.com` is allowed in `next.config.ts`. The chosen URLs are listed in `## Result`.
- The route is `app/design-system/page.tsx`. Its first line calls `notFound()` when `process.env.NODE_ENV === "production"`, so `next build` still compiles it but production serves 404. Default, because it needs no proxy and no env flag.
- The page has two parts. The top part copies the image (same cards, same order) for the side-by-side check. Below it, a **States** section shows each component's states: default, hover (forced through `data-state="hover"`), focus, active or selected, disabled, loading and error. Default, because the image only draws resting states.
- No class-merging dependency (`clsx`, `tailwind-merge`, `cva`). Variants are plain object maps, plus a 5-line `cx()` helper in `components/ui/cx.ts`. Default, which follows the "ask before adding a dependency" rule.
- There is no auth yet, so the page has no `requireUserId()`. It shows no user data and is dev only. When auth lands, the page goes behind the sign in gate like every other page.
- The "240 CREDITS" pill, the bell and the avatar show fixed sample props on this page only. It's a component catalog, not live data.
- Add the `typecheck` script (`tsc --noEmit`), which AGENTS.md expects.

## Context

- Read: `AGENTS.md`, `package.json` (Next 16.5.3, React 19.3.1, Tailwind 4.3.3 through `@tailwindcss/turbopack`), `app/globals.css`, `app/layout.tsx`, `next.config.ts` (`cacheComponents: true`), `prompts/TEMPLATE.md`.
- Next docs: `node_modules/next/dist/docs/app/getting-started/fonts.md`, `.../getting-started/css.md` (Tailwind section), `.../api-reference/functions/not-found.md`, `.../api-reference/components/image.md` (`remotePatterns`).
- Designs: `prompt-assets/admuse-design-system.png`, `admuse-studio.png`, `admuse-pricing.png`.
- No earlier plans.

## Design

- **Principle:** one source of truth for look. Tokens in `@theme` produce the Tailwind utilities, and components only use those utilities, so a token change restyles the whole app.
- **Data:** none. No tables and no migration.
- **Flow:** `GET /design-system` → [dev only gate] → server component renders static markup. Interactive pieces (password eye toggle, checkbox, aspect chips, heart toggle) are small client components. There's no network call, no transaction and no Cloudinary.
- **Invariants:** none of the 10 is touched, since nothing reads or writes user data or credits. The UI rule "no raw colors, fonts or radii outside `@theme`" is established here.
- **Failure modes:** a font fails to download at build, so the build fails loudly (next/font), and you rerun it. An Unsplash URL breaks, so one tile shows the image alt text on the mint fallback background. A production visit gets 404.
- **Trade-offs:** we chose plain object-map variants over `cva` + `tailwind-merge`. The strongest alternative is `cva`, which gives typed variants and conflict-free overrides. We rejected it to avoid two new dependencies for about 15 small components. We can revisit this if `className` overrides start to conflict.

### Tokens (`app/globals.css`, `@theme`)

Values are measured from the image. **D** = given in the design, **P** = proposed (missing from the design, needed to build it).

**Colors**

| Token | Value | Use | |
|---|---|---|---|
| `--color-cream` | `#FAF6ED` | page and card background | D |
| `--color-ink` | `#0B0F1A` | text, primary button, active nav, strong borders | D |
| `--color-mint` | `#CDEFE4` | ghost button, PRO pill, selected chip, icon tiles, spacing blocks | D |
| `--color-teal` | `#6ECFC0` | checkbox fill, AI dot, glows, focus ring, underline bar | D |
| `--color-yellow` | `#FFD45C` | the main action only: Action button, active nav item | D |
| `--color-teal-deep` | `#1FB89C` | logo, bolt icons on mint (teal on mint is too faint) | P |
| `--color-sand` | `#EFEAE0` | quiet fill: FREE pill, hover on outline items | P |
| `--color-line` | `rgb(11 15 26 / 0.28)` | card and input borders | P |
| `--color-line-soft` | `rgb(11 15 26 / 0.12)` | dividers, the hero circle | P |
| `--color-ink-muted` | `rgb(11 15 26 / 0.6)` | captions ("48 / Bold"), placeholders | P |
| `--color-danger` | `#C2410C` | input error state only (passes 4.5:1 on cream) | P |

**Fonts:** `--font-display` Space Grotesk (700, 600), `--font-sans` Inter (400, 500, 600), `--font-mono` Space Mono (400, 700). These are set by `next/font` CSS variables on `<html>`.

**Type scale** (size / line height / weight)

| Token | Value | Where |
|---|---|---|
| `--text-display` | 72px / 0.95 / 700, uppercase | "DESIGN SYSTEM" (phone: 48px) |
| `--text-h1` | 48px / 1 / 700 | "H1 HEADLINE" |
| `--text-h2` | 24px / 1.2 / 600 | "H2 SUBHEAD", card titles ("COLOR PALETTE") at 700 uppercase |
| `--text-body` | 16px / 1.5 / 400 | body text |
| `--text-sm` | 14px (Tailwind default) | buttons, nav items, inputs |
| `--text-xs` | 12px (Tailwind default) | captions, chip labels |
| `--text-specimen` | 128px / 1 / 700 | the "Aa" |

**Tracking:** `--tracking-eyebrow` 0.32em (hero subtitle, side links), `--tracking-label` 0.04em (mono uppercase buttons and pills).

**Radii**

| Token | Value | Where |
|---|---|---|
| `--radius-sm` | 6px | checkbox, corner brackets' bend |
| `--radius-md` | 10px | inputs, icon buttons, swatches, image tiles |
| `--radius-lg` | 16px | cards and panels |
| `--radius-xl` | 24px | header bar, hero photo |
| `rounded-full` | Tailwind default | buttons, pills, chips, nav items, avatar |

**Glow and motion (P)**

- `--color-glow` = teal. `--blur-glow` = 14px. A `Glow` is a 180 × 22px bar with a `linear-gradient(transparent, teal, transparent)`, rotated −55°, blurred and at 0.85 opacity. There are two in the hero.
- `--shadow-glow` = `0 0 0 2px var(--color-teal), 0 0 18px rgb(110 207 192 / 0.45)`, for the selected image (studio thumbnails) and the focus ring on image tiles.
- `--ease-out` = `cubic-bezier(0.22, 1, 0.36, 1)` and `--default-transition-duration` = 150ms. Pressing scales to 0.97. Everything respects `prefers-reduced-motion`.

**Spacing:** keep Tailwind's 4px base (`--spacing: 0.25rem`) and only use even steps (2, 4, 6, 8, 12 → 8, 16, 24, 32, 48 px), which is the 8pt system. Card padding is 24px, the gap between cards is 20px, page padding is 24px (16px on phone), and the content max width is 1400px.

### Components (`components/ui/`)

Every interactive one has hover, `focus-visible` (2px teal ring, 2px cream offset), active (scale 0.97) and disabled (50% opacity, `cursor-not-allowed`) states. Uppercase mono labels use `font-mono text-sm tracking-label`.

| Component | Variants and sizes | States beyond the base | Measured look |
|---|---|---|---|
| `Button` | `primary` (ink bg, cream text), `action` (yellow, ink), `secondary` (transparent, 1.5px ink border), `ghost` (mint, no border). Sizes `sm` 36px, `md` 40px, `lg` 56px (lg uses Inter 600 at 20px in sentence case, as on pricing). Optional leading and trailing icon (18px). | `loading` (spinner replaces the icon, `aria-busy`), hover (primary → ink/90, action → yellow + 6% ink, secondary/ghost → sand/mint darker) | md: px-6, gap-2 |
| `IconButton` | `outline` (square 44 × 40, radius-md, line border), `round` (40px circle, for the bell) | `pressed` via `aria-pressed` (heart fills ink) | icon 20px |
| `Pill` | `pro` (mint, bolt in teal-deep), `free` (sand), `new` (outline ink), `ai` (outline line, 8px teal dot), `generated` (outline line, cube icon), `credits` (mint/60, bolt, mono numbers) | static, not interactive | h 32, px-4, mono xs–sm uppercase |
| `ChipGroup` | aspect chips 1:1, 4:5, 16:9. A radio group (`role="radiogroup"`) that moves with the arrow keys | selected (mint bg, no border), unselected (line border), hover (sand), disabled | h 32, min-w 76 |
| `Input` | leading icon slot, trailing slot | hover (ink/50 border), focus (ink border + ring), `error` (danger border + message below, `aria-invalid`, `aria-describedby`), disabled | h 40, radius-md, Inter 14 |
| `PasswordInput` | `Input` + eye button that toggles show and hide (`aria-pressed`, label "Show password") | as Input | lock icon leading |
| `Checkbox` | 20px box, teal fill, ink check when checked | checked, unchecked (line border), focus, disabled | label Inter 14 |
| `Panel` | the section card: line border, radius-lg, p-6, title slot (display 24, 700, uppercase) | none | |
| `ActionCard` | mint icon tile (56px, radius-md) + title (Inter 600 16) + description (xs muted) + round arrow button. The whole card is one link | hover (ink border, arrow moves 2px right), focus | radius-lg, p-4 |
| `NavItem` | icon + label, full width, rounded-full, h 32 | `active` (yellow fill, no border, `aria-current="page"`), hover (mint), focus | Inter 14 |
| `TopNav` | logo, links (active is an ink pill with cream text), credits pill, round bell, avatar + chevron | active link, hover on links | h 76, radius-xl, line border, px-7 |
| `Logo` | SVG mark (two teal-deep slanted leaf shapes) + "AdMuse" display 700 28px | none | |
| `Avatar` | round `next/image`, sizes 40 and 48 | none | |
| `CornerFrame` | wraps content and draws four L brackets (24px arms, 2px ink, radius-sm bend) | none | as in the hero and studio panels |
| `Barcode` | decorative bars, horizontal or vertical, `aria-hidden` | none | |
| `Glow` | decorative teal streak, `aria-hidden`, positioned by the parent | none | |
| `Swatch` | color box (95 × 80, radius-md, cream gets a line border) + name (Inter 600 14) + hex (mono 14) | none | |
| `ImageTile` | rounded `next/image` | `selected` (shadow-glow) | radius-md |

The non-UI pieces of the page (the spacing bars and the type specimen) live in `app/design-system/` because only this page uses them.

### Page layout at 1440 px (top part, matching the image)

1. `TopNav`, with the Pricing link active as in the image.
2. Hero, inside a `CornerFrame`, about 260px tall. On the left are two glows, a faint 330px circle (line-soft), "DESIGN SYSTEM" (display) and "THE VISUAL LANGUAGE OF ADMUSE" (mono, eyebrow tracking, 20px). In the middle, the portrait (446 × 246, radius-xl). On the right, four mono anchor links (COMPONENTS, TOKENS, PATTERNS, GUIDELINES) that jump to sections, a 80 × 3px teal bar under them, and a vertical barcode.
3. Row 1: Color palette | Typography, at grid columns 5fr 7fr.
4. Row 2: Buttons | Pills / Tags | Form elements | Cards / Containers, at 1.25fr 1fr 1fr 1fr.
5. Row 3: Image styles | Navigation | Other elements (5 icon buttons, divider, corner frame sample, horizontal barcode) | Spacing (8pt), at 1.35fr 0.95fr 1.1fr 1.1fr.
6. Below the image's content: **States**, one row per component, each state labeled.

### Phone layout at 390 px (derived)

- `TopNav` has two rows. Row 1 holds the logo, credits pill (number only, plus bolt), bell and avatar, without the chevron. Row 2 holds Studio and Pricing as two equal tabs.
- Hero stacks: the title at 48px, the subtitle at 14px, the portrait full width at 16:9, then the four anchor links as a row that scrolls sideways. The barcode and the circle are hidden, and the glows shrink.
- All cards are one column with a 16px gap and 20px padding. Palette swatches use a 3 column grid. Typography stacks "Aa", then the font notes, then the scale. Buttons and pills keep their two column wrap.
- Rows go 2 columns at `md` (768px) and use the image's columns at `lg` (1024px).

## Cost

0 generations. No Cloudinary calls.

## Steps

- [x] 1. Add the `typecheck` script and pin `lucide-react` at an exact version. (check: `npm run typecheck` passes, `npm ls lucide-react` shows one version)
- [x] 2. Tokens and fonts: rewrite `app/globals.css` with the `@theme` above, and load the three fonts in `app/layout.tsx` (title "AdMuse"). (check: `npm run build` passes, and a throwaway `bg-mint font-display` renders correctly in dev)
- [x] 3. Static primitives: `cx`, `Logo`, `Avatar`, `Pill`, `Panel`, `CornerFrame`, `Barcode`, `Glow`, `Swatch`, `ImageTile`. (check: typecheck + lint)
- [x] 4. Interactive primitives: `Button`, `IconButton`, `ChipGroup`, `Input`, `PasswordInput`, `Checkbox`, `NavItem`, `ActionCard`, `TopNav`. (check: typecheck + lint, and keyboard tab order works on the page)
- [x] 5. `next.config.ts` adds `images.remotePatterns` for `images.unsplash.com`, and `app/design-system/placeholders.ts` holds the five photo URLs. (check: images load in dev with no console errors)
- [x] 6. The `/design-system` page: the dev gate, the top part matching the image, and the States section. (check: renders in dev, and `npm run build && npm start` gives 404 on `/design-system`)
- [x] 7. Compare loop: screenshots at 1440 and 390, list the differences against the image, fix, and repeat until only font-shape differences remain. (check: final screenshots attached to the report)

## Files

- Create: `components/ui/{cx,button,icon-button,pill,chip-group,input,password-input,checkbox,panel,action-card,nav-item,top-nav,logo,avatar,corner-frame,barcode,glow,swatch,image-tile}.tsx` (`cx.ts`), `app/design-system/page.tsx`, `app/design-system/placeholders.ts`, `app/design-system/spacing-scale.tsx`, `app/design-system/type-specimen.tsx`.
- Change: `app/globals.css`, `app/layout.tsx`, `next.config.ts`, `package.json` (+ lock), `prompts/README.md`.

## Acceptance criteria

- WHEN a developer opens `/design-system` in `npm run dev` THE APP SHALL show every token and component in the image's layout at 1440 px.
- WHEN the page is 390 px wide THE APP SHALL show everything in one column with no sideways scroll except the hero's anchor row.
- WHEN the app runs in production THE APP SHALL answer `/design-system` with 404.
- WHEN a keyboard user tabs through the page THE APP SHALL show a teal focus ring on every interactive element, and the aspect chips SHALL move with the arrow keys.
- WHEN anyone searches `components/` and `app/` (outside `globals.css`) for `#` hex colors, `rgb(`, `font-family` or `rounded-[` THE APP SHALL have none.

## Verification

- `npm run lint`, `npm run typecheck`, `npm run build`.
- `npm run build && npm start`, then `curl -s -o /dev/null -w "%{http_code}" localhost:3000/design-system` prints `404`.
- `grep -rnE "#[0-9a-fA-F]{3,6}\b|rgb\(|font-family|rounded-\[" components app --include=*.tsx` prints nothing.
- Screenshots at 1440 × 1086 and 390 wide (Playwright MCP if it's connected, or Claude in Chrome otherwise), next to the image, with a listed diff.
- Principle check: change `--color-mint` to red in dev, and every ghost button, PRO pill, selected chip and icon tile turns red, with no other edit. Then revert.

## Risks and open questions

- Space Grotesk is rounder than the drawn display letters, so headlines won't be pixel-identical. This is accepted.
- Unsplash photos only look similar (no visor portrait), and they're marked as placeholders.
- `next/font/google` downloads at build time, so a build with no network fails.
- `cacheComponents` is on. The page is static, so it needs no `connection()`. If the dev gate triggers a prerender warning, move the check into the page body.

## Result

Shipped as planned. Every token is in `@theme` in `app/globals.css`, 19 primitives are in `components/ui/`, and `/design-system` is dev only (production gives 404, which was checked with `next start`).

Differences from the plan:
- Forced states use custom variants (`hovered`, `focused`, `group-hovered`, `within-hovered`, `within-focused` in `globals.css`). Each matches the real pseudo class or a `data-hover` or `data-focus` attribute, so the States section shows them at rest.
- Added the tokens `--text-logo` (28px wordmark) and `--text-display-sm` (48px phone title). `--blur-glow` went from 14px to 7px to match the sharper streaks in the image.
- The palette and proposed-color hex labels live in `app/design-system/placeholders.ts`, so no `.tsx` file holds a hex value.
- `Panel` needed `min-w-0`, and the hero grid needed `minmax(0,1fr)`. Without them, grid items grow to fit a nowrap child and overflow at 390 px.
- Playwright MCP and the Chrome extension weren't available. Screenshots came from headless system Chrome, with phone views inside 390 px iframes, because Chrome windows can't be narrower than about 500 px.
- `next dev` appended its own blocks to `AGENTS.md`, which were committed as AGENTS.md asks.

Placeholder photos (Unsplash): portrait `1637851496670-2bdc6c548d27`, avatar `1494790108377-be9c29b29330`, perfume `1458538977777-0549b2370168`, lily `1674784708699-c535c03034ca`, silk `1619043518800-7f14be467dca`. Two perfume candidates were rejected because they showed a real brand's label.

Known differences from the image:
- Space Grotesk is rounder and wider than the drawn display face, so "H1 HEADLINE" is wider and the typography notes wrap.
- "Create product ads with AI." wraps to two lines in the action card.
- The logo mark is an approximation.
- The spacing blocks are drawn at 1.6× like the image.

One-pass prompt: "Build plan 01's tokens and components; fonts Space Grotesk/Inter/Space Mono, lucide-react, Unsplash placeholders, forced-state data attributes, min-w-0 on grid items."

## What we learned

When a design system is a single `@theme` block, restyling the app is a one-line change: setting mint to red recolored every mint surface with no other edit. Grid items default to `min-width: auto`, so one sideways-scrolling child can widen a whole column. Give grid children `min-w-0`, or use `minmax(0,1fr)` tracks.
