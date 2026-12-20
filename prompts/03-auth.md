# 03 · Sign in and sign up (Clerk)

Status: done

**Request:** @prompt-assets/admuse-signin.png @prompt-assets/admuse-signup.png Add sign in and sign up with clerk using the clerk skills. Build both pages from the attached designs with clerk's own components, style with our tokens, with email and password, and continue with Google. Send sign out visitors to sign in on every page except pricing. Check the user again inside every server action and add an account menu at the bottom of the sidebar.

The images are `prompt-assets/admuse-signin.png` and `prompt-assets/admuse-signup.png` (1448 × 1086, about 1:1 for a 1440 px screen).

## Goal

A visitor who isn't signed in and opens any page except `/pricing` lands on `/sign-in`. There they sign in with email and password or with Google, on a page that looks like the design and is built from Clerk's own `<SignIn />`, themed with our tokens. `/sign-up` is the mirror page for new accounts. Once signed in, `requireUserId()` returns the real Clerk user id everywhere: pages, layout parts and the server action. An account menu (Clerk's `<UserButton />`) sits at the bottom of the chat sidebar and behind the header avatar, with Manage account and Sign out.

## Out of scope

- Clerk Billing, plans, `has()` and `lib/entitlements.ts`. The usage numbers still come from the sample.
- The `User` table and inserting it on first write (that comes with the database).
- Webhooks, organizations, MFA, passkeys and other providers than Google.
- The `/pricing` page itself. It stays public in the proxy, but until it is built it shows Next's 404.
- Terms of Service and Privacy pages, so no Terms checkbox on sign up.
- Notifications. The bell is left off the signed-out header (there's nothing to notify about).
- Production Clerk instance, own Google OAuth credentials and deploy.

## Decisions

- **Hero photos reuse our Unsplash placeholders** (your choice): `photoIds.perfumeGold` (an unlabelled perfume bottle; the lily photo has no product in it, so it was swapped at build time) on sign in and `photoIds.headphones` on sign up, both from `lib/data/sample-photos.ts`, marked `PLACEHOLDER`. The host is already allowed. Each is checked at full size for brand labels before use.
- **Fields are Clerk's own** (your choice). Remember me and Confirm password are dropped, because Clerk's components have neither (session length is an instance setting). Full name becomes Clerk's First name and Last name fields. Terms is left out until those pages exist. Clerk's own password eye toggle and "Forgot password?" stay.
- **Account menu: sidebar and header** (your choice). Clerk's `<UserButton showName />` replaces the barcode at the bottom of the sidebar and appears at the bottom of the phone drawer. The header's avatar button, which does nothing today, becomes the same `<UserButton />` (avatar only), so the menu is reachable below 1280 px without opening the drawer.
- **Sample data in development only** (your choice). In development `lib/data/studio.ts` maps any signed-in user to the sample owner, so you see the sample chats and Pro usage. The "other user's chat" still belongs to someone else and stays not found. In production a user sees only their own (today: nothing, Free numbers). The mapping is one function in `lib/data/studio.ts` and leaves with the database.
- **Clerk's own components, styled with tokens.** `appearance.variables` on `ClerkProvider` point at tokens (`var(--color-ink)`, `var(--font-sans)`, `var(--radius-lg)`). `appearance.elements` classes go on each component, never on the provider, because they leak into the profile modal (AGENTS.md gotcha). Inputs get `max-h-none` to beat Clerk's 36 px cap.
- **Our heading, Clerk's form.** The eyebrow pill, the big heading and the subtitle are our markup. Clerk's own card header is hidden (`header: "hidden"`), and its card chrome (shadow, background, border) is removed, so the form sits on the cream page like the design.
- **Google below the form.** `options.socialButtonsPlacement: "bottom"` and `socialButtonsVariant: "blockButton"`, so the order matches the design: fields, the dark main button, OR, Continue with Google.
- **The main button is ink, not yellow.** The designs show it black. Yellow stays reserved for the studio's Generate and Download.
- **Auth pages live in a route group** `app/(auth)/` with its own layout: the header (logo, Studio, Pricing, no credits, no avatar, no bell), then the two-column card. The existing bare pages under `app/sign-in` and `app/sign-up` move there. Each keeps the optional catch-all and a `<Suspense>` around the Clerk component, as the Clerk skill requires under Cache Components.
- **`TopNav` gets an `account` slot** instead of `avatarSrc`, and `credits` becomes optional. The studio passes the `<UserButton />`, the auth layout passes nothing. The design system page passes a plain `Avatar`, so it still shows the header at rest. `sampleAvatar` is no longer used anywhere and is removed.
- **The proxy is the optimistic gate, with a plain allow list.** `clerkMiddleware(async (auth, req) => …)` calls `auth.protect()` unless the path is `/sign-in`, `/sign-up` or `/pricing` (or below them). `createRouteMatcher` is deprecated in `@clerk/nextjs` 7 (its type says so), so the allow list is a small function, not a matcher. The Clerk skill prefers a bare `clerkMiddleware()`, but you asked for every page to redirect, and a page under `loading.tsx` can only redirect after streaming starts (HTTP 200). The proxy gives a real 307 before anything renders.
- **`requireUserId()` is the real check.** Its body becomes `auth()`, then `redirectToSignIn()` when there's no user. It keeps `await connection()` first, for the clock rule. Every page, async layout part and server action already calls it on its first line, so no call site changes. In the server action a missing session redirects to sign in and nothing runs.
- **Keys move from `.env.local` to `.env`** (AGENTS.md: the Clerk CLI writes `.env.local`). `.env.example` is created with the names, and `.gitignore` gets `!.env.example`, because `.env*` ignores it today.
- **Pin `@clerk/nextjs` to `7.15.3`.** It is already installed as `^7.15.3` (uncommitted). The project pins exact versions. This plan's approval is the approval for this dependency. No `@clerk/ui` for appearance types: the appearance object is small and screenshots prove it.
- **Clerk's styles go in a CSS layer** (found at build time). Clerk's styles aren't in any layer, so they beat Tailwind's `@layer utilities` and every element class was ignored. `cssLayerName: "clerk"` on the provider and `@layer theme, base, clerk, components, utilities;` at the top of `globals.css` put Clerk below our utilities.
- **Proposed token `--text-display-md` (4rem)** for the auth headings. At `display` (4.5rem) "Create your AdMuse account" wraps to three lines where the design has two.
- **Phones.** Below `lg` the photo is hidden and the form fills the width inside the corner frame. The header keeps its two-link row from the studio. Derived, because the designs are desktop only.

## Context

- Designs: `prompt-assets/admuse-signin.png`, `prompt-assets/admuse-signup.png`, and `prompt-assets/admuse-studio.png` for the sidebar.
- Skills loaded: `clerk-nextjs-patterns` (Cache Components, `auth()` in Suspense, Server Actions), `clerk-custom-ui` (appearance variables, elements, options).
- Package: `@clerk/nextjs` 7.15.3, `@clerk/react` 6.22.4. `createRouteMatcher` is marked `@deprecated` in `node_modules/@clerk/nextjs/dist/types/server/routeMatcher.d.ts`. `UserButton` takes `showName`.
- Code: `lib/auth.ts` (stub), `proxy.ts` (bare `clerkMiddleware()`), `app/layout.tsx` (provider added, uncommitted), `app/(studio)/layout.tsx`, `app/(studio)/actions.ts`, `components/ui/top-nav.tsx`, `components/studio/chat-sidebar.tsx`, `components/studio/chats-drawer.tsx`, `lib/data/studio.ts`, `lib/data/sample-photos.ts`.
- Plans: 01 (tokens, `CornerFrame`, `Pill`), 02 (the auth stub and `requireUserId()` call sites).
- Not reachable this session: the Clerk MCP needs re-authentication and the Clerk CLI isn't installed, so the instance's sign-in settings weren't read. See "You need to" below.

## Design

- **Principle:** two gates with different jobs. The proxy is an optimistic redirect that keeps signed-out visitors off pages, and `requireUserId()` at the top of every entry point is the check that data access relies on.
- **Data:** none. No tables, no migration. Clerk owns identity.
- **Flow (signed-out visitor opens `/chat/abc`):**
  1. Proxy: path isn't in the allow list, `auth.protect()` finds no session and answers 307 to `/sign-in?redirect_url=…`.
  2. `/sign-in` renders our heading and Clerk's `<SignIn />`. [network call] Clerk's Frontend API handles the password or Google.
  3. Clerk sends the browser back to `redirect_url` (or `/`).
  4. Proxy: a session, so through. The layout parts and the page call `requireUserId()`, which reads `auth()` and returns the Clerk user id. Data functions filter by it.
- **Flow (server action):** `sendPrompt` calls `requireUserId()` first. No session: `redirectToSignIn()` throws a redirect and nothing else runs. Then zod, then the data call scoped by `userId`.
- **Invariants:** 1 (Ownership): every read still filters by `userId`, now the real one. The development-only sample mapping changes which owner a signed-in user reads as, never lets one user read another's rows, and the not-yours chat stays not found. 9 (Validate): unchanged, the action still validates after the user check. No credit or job invariant is touched.
- **Failure modes:** Clerk's Frontend API down: the sign-in page can't load its form, and protected pages redirect to it. Nothing is written, so nothing to clean up. A session that expires between the proxy and the action: the action's own check redirects. The proxy misses a route (matcher gap): `requireUserId()` still redirects or refuses.
- **Trade-offs:** chosen: proxy gate with an allow list plus the per-resource check. Rejected: a bare `clerkMiddleware()` with `auth.protect()` only in each resource, as the Clerk skill prefers. It is simpler, but pages under `loading.tsx` would redirect after streaming starts and answer HTTP 200, and you asked for every page to send visitors to sign in.

## Cost

Zero generations. Sign in and sign up cost nothing in Cloudinary. Clerk's dev instance is free.

## Steps

- [x] 1. Pin `@clerk/nextjs` to `7.15.3`. Move the Clerk keys from `.env.local` to `.env`, create `.env.example` with the names, add `!.env.example` to `.gitignore`. (check: `npm ls @clerk/nextjs`, `git check-ignore .env.example` prints nothing)
- [x] 2. `ClerkProvider` appearance variables from tokens in `app/layout.tsx`. (check: typecheck)
- [x] 3. `proxy.ts` with the allow list. (check: signed out, `curl -I` of `/` and `/chat/x` gives 307 to `/sign-in`, `/sign-in`, `/sign-up` and `/pricing` don't redirect)
- [x] 4. `requireUserId()` reads `auth()` and redirects to sign in. Development sample mapping in `lib/data/studio.ts`. (check: typecheck, signed in the studio shows the sample chats, `/chat/other-users-chat` is not found)
- [x] 5. `app/(auth)/layout.tsx`, `components/auth/auth-card.tsx` and `components/auth/appearance.ts`. Move both pages into the group, add our heading, photo and quote card. Check the two photos at full size. (check: both pages at 1440 px against the designs)
- [x] 6. `TopNav` `account` slot and optional credits. `components/studio/account-menu.tsx` wraps `<UserButton />`. Put it at the bottom of `ChatSidebar` (in place of the barcode) and in the header. Update the design system page. Remove `sampleAvatar`. (check: open the menu, Manage account opens, Sign out lands on `/sign-in`)
- [x] 7. Phones and compare pass at 390 px and 1440 px for sign in, sign up and the studio sidebar. Fix and repeat. (check: screenshots)
- [x] 8. Lint, typecheck, build. (check: all pass)

## Files

- Create: `app/(auth)/layout.tsx`, `app/(auth)/sign-in/[[...sign-in]]/page.tsx`, `app/(auth)/sign-up/[[...sign-up]]/page.tsx`, `components/auth/auth-card.tsx`, `components/auth/appearance.ts`, `components/studio/account-menu.tsx`, `.env.example`, `.env` (moved, ignored).
- Change: `proxy.ts`, `lib/auth.ts`, `app/layout.tsx`, `app/(studio)/layout.tsx`, `components/ui/top-nav.tsx`, `components/studio/chat-sidebar.tsx`, `components/studio/chats-drawer.tsx`, `lib/data/studio.ts`, `lib/data/sample-photos.ts`, `app/design-system/page.tsx`, `package.json`, `package-lock.json`, `.gitignore`, `prompts/README.md`.
- Delete: `app/sign-in/`, `app/sign-up/` (moved), `.env.local` (moved).

## Acceptance criteria

- WHEN a signed-out visitor opens any page except `/sign-in`, `/sign-up` and `/pricing` THE APP SHALL answer 307 to `/sign-in` with the page as `redirect_url`.
- WHEN a visitor signs in with email and password or with Google THE APP SHALL return them to the page they asked for, or `/`.
- WHEN a server action runs without a session THE APP SHALL redirect to sign in before validating input or touching data.
- WHEN a signed-in user opens the account menu THE APP SHALL show their name and email, Manage account and Sign out, and Sign out SHALL land on `/sign-in`.
- WHEN the sign in and sign up pages render at 1440 px THE APP SHALL match the designs in layout, type, colors, radii and copy, except for the fields listed under Decisions.
- WHEN they render at 390 px THE APP SHALL show the form full width with no sideways scroll.

## Verification

- `npm run lint`, `npm run typecheck`, `npm run build`.
- Signed out: `curl -sI localhost:3000/`, `/chat/perfume-campaign`, `/design-system` give 307 to `/sign-in`. `/sign-in`, `/sign-up` give 200, `/pricing` isn't redirected (404 until the page exists).
- Principle (the second gate): temporarily add `/chat` to the allow list, open `/chat/perfume-campaign` signed out, and see the page's own `requireUserId()` send it to sign in with no chat data in the body. Then remove the change.
- Sign up a test user `…+clerk_test@example.com` (dev code 424242), sign out, sign back in with the password. Then Continue with Google once. Check both users in Clerk's dashboard.
- Playwright screenshots of `/sign-in`, `/sign-up` and `/` (sidebar with the account menu open) at 1440 px and 390 px, compared against the designs, differences listed and fixed.

## Risks and open questions

- The instance's settings weren't read (MCP needs sign-in). Email and password, Google, and first and last name must be on in Clerk's dashboard, or the form won't match. Development instances use Clerk's shared Google credentials, so no Google Cloud setup is needed in dev.
- Clerk may show the password on a second step instead of under the email, depending on instance settings. If so, the design's single-screen form isn't reachable with Clerk's components, and that's listed as a difference.
- The design's icons inside the inputs (mail, lock, person) and placeholder-only fields: Clerk's inputs have visible labels and no icon slot. Labels stay (they're also better for accessibility), icons are left out, listed as differences.
- Development instances show a "Development mode" strip in Clerk's footer. It goes away in production.
- Element class names (`formFieldInput`, `socialButtonsBlockButton`, `footerAction` …) aren't typed without `@clerk/ui`. A wrong key fails silently, so each one is proven by the screenshots.

## Result

Shipped as planned: Clerk's `<SignIn />` and `<SignUp />` on pages built from the designs, the proxy gate with an allow list, the real `requireUserId()`, the account menu in the sidebar, drawer and header, and the development-only sample owner. The user ran the signed-in test (sign up, sample chats, account menu, Sign out, Google) and confirmed it.

How it differed:
- Sign in uses the unlabelled perfume photo, not the lily, which has no product in it.
- Clerk's styles had to move into a CSS layer (`cssLayerName: "clerk"`), because unlayered they beat every Tailwind class on its elements.
- Clerk's `cardBox` hides overflow and is 2 px narrower than its card, which cut the input borders, the "Last used" badge and the code boxes until it was set to `overflow-visible`. Our wrapper's own `overflow-hidden` (for the decorative ring) was moved onto the ring alone. The footer row needed `items-center`.
- A proposed token, `--text-display-md` (4rem), keeps "Create your AdMuse account" on two lines.
- Screenshots came from headless Chrome over the DevTools protocol, because neither the Playwright MCP nor the Chrome extension was connected. The signed-out server action test was not run (the dev server rejected the build's action id). The action calls the same `requireUserId()` the page test proved.
- Kept as differences: two-step sign in, "Continue" on the main button, visible labels with no icons inside the inputs, Clerk's faint button gradient and the development footer.

One prompt for one pass: "Add Clerk sign in and sign up from the attached designs with Clerk's own components styled by our tokens (put Clerk's CSS in a `clerk` layer and let its cardBox overflow), proxy gate on everything but /sign-in, /sign-up and /pricing, real requireUserId(), and Clerk's UserButton at the bottom of the sidebar and in the header."

## What we learned

Authentication needs two gates with different jobs. The proxy is an optimistic redirect that gives a clean 307 before anything streams, and the check at the top of every page and action is what data access actually relies on. We proved this by opening the proxy and watching the page refuse on its own. Styling a third-party component is a cascade problem before it is a design problem: check which layer its CSS lands in, and which of its boxes clip, before adjusting any class.
