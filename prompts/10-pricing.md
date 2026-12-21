# 10 · Pricing page and the team's shared pool

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Build a pricing page from the attached design using our design system components. Show the free plan with 10 generations a month and 2 variations. Pro at $19 a month with 200 generations, 4 variations, HD downloads and full chat history, and Team at $49 a month for up to 5 people sharing 600 generations with everything in Pro. @prompt-assets/admuse-pricing.png Keep the plan details in one place so billing can use them later. Make it work on phones and don't connect payments yet.

**Change asked for during review:** One thing. Build pooled usage now. Add a per-workspace usage row so team members draw from one 600 pool. This changes a table that holds data, needs migration, and redoes the plan 08 decision, before any payment exists.

## Goal

Anyone, signed in or not, can open `/pricing` and compare Free, Pro and Team on a laptop or a phone. Free leads into the app. Pro and Team show their price and what they include, with their buttons off until payments exist. Every number on the page comes from `lib/plans.ts`, the file billing will read.

Members of a team also draw from one pool of 600 generations a month. The header shows what is left, each paid action takes from it, a failed one gives it back, and at 0 the team is told so and nothing starts.

## Out of scope

- Payments: Clerk Billing, its plans, checkout and `has()`. No Clerk setting changes.
- Counting or limiting personal accounts. They read as Free and are not charged, exactly as today.
- Making 4 ads per prompt. A team's prompt still makes 2, as every prompt does today, so the new-chat form keeps offering at most 2 to teams too, not the plan's 4.
- The sweeper and `audit:credits`.
- Building HD downloads, or limiting chat history on Free.
- Marking the visitor's current plan, yearly prices, a comparison table, an FAQ.

## Decisions

Answered by the user:

- **Three cards beside the heading on desktop,** because it keeps the design's composition.
- **Pro and Team buttons are disabled, with "Available soon" under them,** because a live button that takes no payment would mislead.
- **The photo is the existing `public/samples/ad-perfume.png`,** rounded, inside the corner brackets. The design's cut-out isn't in the repo.

From the request, over the design:

- Pro has 200 generations, not the 1,000 in the image. Team is new.
- The design's "Basic AI editing", "Advanced AI editing & transforms" and "Priority generation" are left out, because no such difference between the plans was agreed.

From the review:

- **No migration is needed, and plan 08's decision stands.** `UsageMonth` already has one row per workspace and month (`PRIMARY KEY ("workspaceId", month)`, applied in `20261221T1400_teams`), and plan 08 already gives a team its own counter. What is missing is that nothing adds to `used`, and every workspace gets Free's limit of 10. So this plan builds the charge and the refund, not a table.
- **Every team gets the Team limits for now,** because no payment can say which team bought the plan. Billing replaces this one rule in `lib/entitlements.ts`.
- **Only teams are charged,** because that is what was asked for. One personal account already has 11 real generations this month, so charging those too would lock it out until January.
- **This month's team counter is corrected once,** from 0 to 4, the cost of its jobs that didn't fail. Otherwise the pool would start too full.

Defaults:

- **Free also lists "Downloads in 1:1, 4:5 and 16:9"**, from the design, because it is true today. "Chat history (limited)" is left out, because no limit has been chosen.
- **Yellow is only on Pro,** because yellow is for the main action. Free and Team use `secondary`.
- **The page is public** (`proxy.ts` already allows it), so it does not call `requireWorkspace()`. The header reads an optional session instead: signed in shows credits and the account menu, signed out shows the logo and links.
- **Get Started** goes to `/sign-up` when signed out and to `/` when signed in.

## Context

- Design: `prompt-assets/admuse-pricing.png` (1448 × 1086).
- Code read: `lib/plans.ts`, `lib/auth.ts`, `lib/data/studio.ts` (`getUsage`), `lib/data/types.ts`, `lib/data/sample-photos.ts`, `proxy.ts`, both layouts, `components/ui/`, `app/globals.css`, `/design-system`.
- Skill: `clerk-billing`. A team subscription belongs to an organization, so it must be a Clerk Organization Plan, checked as `org:team`. Clerk enforces the seat limit when people are invited, and the limit can't be changed after the plan is created.
- To read before building: in `node_modules/next/dist/docs/`, `messages/blocking-prerender-dynamic.md` and the Cache Components and `<Link>` pages.
- Builds on plans 01 (primitives), 03 (public path), 08 (teams are workspaces, usage is per workspace, 5 members at most).

## Design

- **Principle:** one source of truth. The page draws the same plan data that the pool enforces, so what is sold and what is allowed can't drift apart. And the check and the charge are one statement, so two teammates can't spend the same last generation.
- **Data:** no new tables, columns or migration. One existing `UsageMonth` row is corrected. `lib/plans.ts` grows from two numbers per plan to:

  | | `free` | `pro` | `team` |
  |---|---|---|---|
  | `name` | Free | Pro | Team |
  | `price` (whole USD per month) | 0 | 19 | 49 |
  | `generations` (per UTC month) | 10 | 200 | 600 |
  | `variations` | 2 | 4 | 4 |
  | `seats` | 1 | 1 | 5 |
  | `payer` (who subscribes) | user | user | organization |
  | `features` | none | `four_variations`, `hd_download`, `full_history` | the same list as Pro |

  `PLANS.free.generations` and `.variations` keep their names, so other readers don't change. Team reuses Pro's `features` constant, so "everything in Pro" stays true by construction. Card copy lives in `components/pricing/`, and it takes every number from `PLANS`.
- **Flow:** the frame, heading, photo and cards are static. Two small parts stream in behind their own `<Suspense>`: the header (session, then `getUsage()` when signed in) and the Get Started link (session only, falling back to `/sign-up`).
- **Pool flow:**
  1. `planFor(caller)` in the new `lib/entitlements.ts` returns `team` when `workspaceId` is not the user's own id, and `free` otherwise. `getUsage()` and the charge both ask it.
  2. [transaction] A send saves its Message first (its key stops a repeat), opens the month, then charges the whole cost at once: `UPDATE "UsageMonth" SET used = used + $cost WHERE "workspaceId" = $workspace AND month = $month AND used + $cost <= $limit`, through `db.raw.sql`. 0 rows means the pool is short, so everything rolls back and the form says "Your team doesn't have enough generations left this month." Then the jobs are saved.
  3. Edit, Background, Remove and Retry charge 1 the same way. The 16:9 fill charges after its job is saved, so a second press hits the unique index and rolls back its charge.
  4. [network call] The jobs run after the commit, as today.
  5. [transaction] `fail()` moves the job to failed and, only if it changed 1 row, takes its `cost` off the month it was charged to.
- **Invariants:**
  - 1 (ownership): the charge, the refund and the pill all use the session's `workspaceId`.
  - 2 (credits move only in a transaction): first real use. The charge commits with its jobs, and the refund with the failure.
  - 3 (idempotency): a repeated send, retry or fill rolls back its own charge.
  - 4 (forward only): a job fails once, so it is refunded once.
  - 5 (no transaction across a network call): unchanged.
- **Failure modes:** if the server dies after a charge, the job is still live, and the existing recovery completes it or fails and refunds it when someone opens the chat. If the database is down, the header leaves the credits pill out and logs the error, and the prices still show. If a plan number changes, the page follows it.
- **Trade-offs:** charging only teams adds one condition that billing will remove. The rejected option, charging everyone now, is simpler code but blocks a personal account today. And our own cards instead of Clerk's `<PricingTable />`. Clerk's table needs Billing switched on, and shows user and organization plans in separate tables, so it can't draw this design. The cost is that prices will exist in Clerk too, so the billing plan needs the `check:billing` comparison that `docs/data-model.md` already describes.

### Page

Outer frame as on the auth pages: `mx-auto max-w-[1400px] p-4 md:p-6`, `bg-cream`, column with `gap-6 lg:gap-10`.

1. **Header:** `TopNav` with Studio and Pricing, Pricing active (ink pill). Fallback is `HeaderSkeleton`.
2. **Main:** `CornerFrame` around everything, padding `p-4 lg:p-6`.
   - **Left column:** a mint label "Pricing" with an arrow (`rounded-full bg-mint/60`, mono, uppercase). Then `h1` "Choose your plan" in uppercase `font-display`, on two lines, `text-display-sm`. Then "Generate, edit, and create high-impact product ads with AI." in `text-body`. Then the photo in its own `CornerFrame`, with a `Glow` at its top right.
   - **Cards:** a list of three `Panel`s with `border-ink` and `rounded-xl`, equal height, buttons lined up at the bottom. Each has:
     - a `Pill` (`free`, `pro`, and `pro` for Team), as the `h2`
     - the price in `font-display text-display-md`, with "/ month" beside it in `text-body`
     - one line of copy, then a `border-line-soft` divider
     - the list, with a lucide `Check` at stroke 1.75 and the number in semibold
     - a full width `lg` button. Pro also has the arrow at its right edge and a `Glow` in the card's top right corner, clipped to the card.
3. **Footer strip:** `Barcode` on the left, "AdMuse / Pricing" in mono `text-ink-muted` on the right.

### Copy

| | Free | Pro | Team |
|---|---|---|---|
| Line | Try AdMuse and create stunning ads. | Unlock the full power of AdMuse for creators and businesses. | One shared plan for up to 5 people. |
| List | **10** generations / month | **200** generations / month | **600** generations / month, shared |
| | **2** variations per prompt | **4** variations per prompt | Up to **5** people |
| | Downloads in 1:1, 4:5 and 16:9 | HD downloads | Everything in Pro |
| | | Full chat history | |
| Button | Get Started | Upgrade to Pro (disabled) | Upgrade to Team (disabled) |
| Note | | Available soon | Available soon |

The note is tied to its button with `aria-describedby`.

### Screen sizes

- **1360 px and up:** left column of 280 px, then three equal cards in one row.
- **1024 to 1359 px:** heading and photo side by side on top, the three cards in a row below.
- **Below 1024 px:** one column. Label, heading, text, Free, Pro, Team, then the photo last so the prices come first. Grid items get `min-w-0`, and nothing scrolls sideways at 390 px.

Tokens: every value maps to an existing token. `Panel`'s base border and radius can't be overridden by `className` (there is no tailwind-merge), so `Panel` gains a `variant="outlined"` prop, shown on `/design-system`. `Pill` can't be a heading, so it goes inside the `h2`.

## Cost

Prices for users don't change: 1 generation per image, now really taken from a team's pool. Tests spend 0 generations and 0 Cloudinary credits, because the pool is tested straight against the database.

## Steps

- [x] 1. Extend `lib/plans.ts`. (check: typecheck, and the studio header still shows the same credits)
- [x] 2. `lib/entitlements.ts`, `lib/data/usage.ts` (charge and refund), and the calls in `lib/jobs/transitions.ts` and `lib/data/studio.ts`. (check: `npm run check:jobs -- teams` and `-- fills`)
- [x] 3. Correct this month's team counter: check that no team job is live, then set `used` to the cost of its jobs that didn't fail. (check: print the row before and after)
- [x] 4. `Panel` `outlined` variant and its cell on `/design-system`. (check: screenshot)
- [x] 5. Optional session in `lib/auth.ts`, the pricing components and `app/pricing/page.tsx`. (check: lint, typecheck, build, and 200 signed out)
- [x] 6. Compare with the design at 1440 px and 390 px, also check 1024 px, fix the differences and repeat. (check: screenshots)
- [x] 7. Update `docs/data-model.md` and propose the `AGENTS.md` lines. (check: the user approves the `AGENTS.md` lines)

## Files

- Create: `lib/entitlements.ts`, `lib/data/usage.ts`, `app/pricing/page.tsx`, `components/pricing/pricing-header.tsx`, `components/pricing/plan-card.tsx`, `components/pricing/plan-copy.tsx`, `components/pricing/plan-buttons.tsx`.
- Change: `lib/jobs/transitions.ts`, `lib/data/studio.ts`, `lib/data/types.ts` (the `team` plan and the `limit_reached` error), `app/(studio)/actions.ts` (its message), `scripts/check-jobs.ts`, `lib/plans.ts`, `lib/auth.ts` (add `getWorkspace()`, which returns null when signed out), `components/ui/panel.tsx`, `app/design-system/page.tsx`, `docs/data-model.md` (the "Their plan" row: add Team, paid for by the organization; and that teams are charged from this plan on, personal accounts from billing), `prompts/README.md`.
- At close-out, with approval: `AGENTS.md` (three plans, Team's limits, teams are charged now and personal accounts aren't, `lib/plans.ts` holds prices too, `/pricing` uses the optional session).

## Acceptance criteria

- WHEN a signed-out visitor opens `/pricing` THE APP SHALL answer 200 and show the three plans, with no credits and no account menu.
- WHEN a signed-in user opens `/pricing` THE APP SHALL show the open workspace's credits and the account menu, with Pricing active.
- WHEN a price or limit in `lib/plans.ts` changes THE PAGE SHALL show the new value with no other edit.
- WHEN someone presses Get Started THE APP SHALL open `/sign-up` if they are signed out and the studio if they are signed in.
- WHEN someone tries the Pro or Team button THE APP SHALL do nothing, and the button SHALL be announced as disabled with "Available soon".
- WHEN the page is 390 px wide THE APP SHALL stack the plans in one column with no sideways scroll.

- WHEN any member of a team makes an ad THE APP SHALL take it from the team's one pool, and every member SHALL see the same number left.
- WHEN a team has fewer generations left than a request costs THE APP SHALL save nothing, start nothing and say why.
- WHEN a team's job fails THE APP SHALL give its cost back exactly once.
- WHEN a personal account makes an ad THE APP SHALL behave as it does today.

## Verification

- `npm run check:jobs`, all four parts, with these new team checks. **The second principle:** with 599 of 600 used, members A and C each start an edit at the same moment, and exactly one job exists and `used` is 600. A 2-ad prompt with 1 left saves nothing. A repeated send, retry and fill charge once. Two `fail()` calls at once refund once. A personal account's `used` stays 0.
- `npx prisma migration status` is still clean, with no new migration.

- `npm run lint`, `npm run typecheck`, `npm run build`.
- `curl -sI localhost:3000/pricing` signed out gives 200.
- Screenshots at 1440, 1024 and 390 px, signed out, and at 1440 and 390 px signed in as a Clerk test user. At each width `document.documentElement.scrollWidth` equals the window's width.
- Keyboard: Tab reaches the nav and Get Started with a visible ring, and skips the disabled buttons.
- **The principle:** change Team's `generations` to 601 for a moment and see the card follow, then put it back. Search `app/pricing` and `components/pricing` for typed-in prices and limits, and find none.
- **Failure:** make `getUsage()` throw for a moment. The page still shows its prices, without the credits pill.

## Risks and open questions

- **The page sells things that don't exist yet.** HD downloads don't exist, and everyone has full chat history today. Both must be built before the Pro button is switched on.
- **Anyone can create teams, and each new one gets 600 free generations** until billing. Don't deploy publicly before then. In practice the Cloudinary add-on's 50 credits a month (about 8 ads) runs out first.
- **Four variations per prompt isn't built.** The card promises it, and every prompt makes 2.
- **For the billing plan:** what does a team without a Team plan get, and does a member's own Pro count inside a team?
- **Clerk's seat limit is fixed when the plan is created,** so 5 should be final before then.

## Result

`/pricing` shows Free, Pro and Team from `lib/plans.ts`, and a team's members draw from one pool of 600 a month.

- **Pool:** `npm run check:jobs` passes in all four parts, with 11 new team checks. With 1 generation left, four edits by two members at once start one. Repeats charge once, and five failures at once refund once.
- **Existing team:** its December counter went from 0 to 4 in one checked transaction. No migration was needed.
- **Page:** 200 when signed out, and no sideways scroll or cut-off button at 1440, 1360, 1280, 1024, 768 and 390 px. Signed in, the header shows 10 for a personal account and 600 for a new team. Changing 600 to 601 in `lib/plans.ts` changed both the card and the header. With the usage read failing, the prices stay and the credits pill goes.
- **Spent:** no generations and no Cloudinary credits.

What differed from the plan:

- **The wide layout starts at 85rem, not 1360px.** Tailwind can't sort a px breakpoint against its rem ones, so `lg:` won and 1440 px got the tablet layout.
- **No test users existed,** so the signed-in checks used throwaway `+clerk_test` accounts and a throwaway team, deleted afterwards.

Not tested: the "not enough generations" message in a browser (the database checks cover the refusal), and a real paid ad in a team.

One-pass prompt: "Build public `/pricing` from the design with three `Panel` cards, every number from `lib/plans.ts`, upgrade buttons disabled. Charge teams only, against the existing `UsageMonth` row, with one conditional UPDATE in the transaction that queues the jobs, and refund in `fail()`. Use rem for custom breakpoints."

## What we learned

A shared limit is safe only when checking it and spending it are one step. Reading "1 left" and then spending it lets two teammates both win. And look at what the database already has before adding to it, because the pool's row had been there since teams were built.
