# 11 · Real billing with Clerk

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Now connect real billing with clerk billing using the clerk billing skill, where a person buys pro and team admin buys team. The upgrade button opens clerk's checkout, and limits and features come from the plan of whatever is open, personal or a team, checked on the server every time. An unpaid team can invite people but not generate. Every paid action spends those monthly generations, gives them back when a job fails, and can never charge twice or go over the limit, even with a double click, a retry or 5 requests at once. Show the plan and generations left in the studio.

## Goal

A person can buy Pro and a team admin can buy Team, in Clerk's checkout, from the buttons on `/pricing`. Whatever is open, personal or a team, gets the limits and features of its own plan, read from the session on every request. Every paid action, personal ones included, takes from that month's generations and gives them back if it fails. A team that hasn't paid can invite people and see its chats, but can't generate. The studio header shows the plan and the generations left.

## Out of scope

- HD downloads. They come off the Pro card until their own plan, because they need an upscale job with its own cost.
- Yearly prices, free trials, coupons, buying extra generations, emails about failed payments.
- Webhooks. The session token already carries the plan, and we store no copy of it.
- Production: it needs your own Stripe account. Nothing is deployed here.
- The sweeper and `audit:credits` (failure handling).

## Decisions

Answered by the user:

- **Build 2 to 4 variations and the 30 day history limit now, and take HD off the cards,** because a button that takes money must not sell something that doesn't exist.
- **Correct the one uncounted personal account from 0 to 11 for December,** so the counter matches its jobs. It shows 0 left until January 1 or an upgrade to Pro.
- **Upgrade to Team from a personal account opens Create team first,** because Clerk sells Team only to an open team.

From the request:

- **The open workspace's plan is the only one that counts.** A member's own Pro does nothing inside a team, and a team's plan does nothing for their personal account.
- **An unpaid team has a limit of 0.** The same conditional charge refuses it, so there is no second rule to forget.

Defaults:

- **Clerk's `has()` decides, always with a scope:** `org:team` and `user:pro`. In the installed `@clerk/shared` 4.55.0 a plain `has({ plan: "pro" })` matches a person's or a team's plan alike, so the scope is what keeps them apart.
- **Features come from the plan's entry in `lib/plans.ts`, not from `has({ feature })`.** This changes a line in `docs/data-model.md`. One answer from Clerk can't contradict itself, and `check:billing` keeps Clerk's feature list the same.
- **We trust the session token, not a call to Clerk per request.** It is signed and lives 60 s, so an ended plan can work for up to a minute more. Asking Clerk each time would add a network call to every page and stop the app when Clerk is slow.
- **An upgrade counts at once,** because the browser asks for a new token when the payment succeeds. Teammates get theirs within a minute.
- **What was used stays used.** An upgrade raises the limit and keeps `used`. A downgrade below `used` shows 0 left. Limits still reset on the 1st, UTC, not on the payment date.
- **Seats need no new setting.** Clerk gives every team the instance's limit of 5 members, paid or not, which is already set and equals Team's 5 seats.
- **2 variations stay the starting choice,** because each one costs a generation. Pro and Team can pick 3 or 4, in a new chat and in an open one.
- **An unpaid team gets Free's 30 days of history.** Nothing is ever deleted, and an older chat opens again after an upgrade.
- **Only team admins can buy.** Other members see "Ask a team admin to buy Team."

## Context

- **Clerk today** (app Muse, development): billing is off with no plans. Teams are on, optional, and capped at 5 members. A dry run of the setup in step 1 was accepted. One team exists, Test Team with 2 members, and it becomes unpaid when this ships.
- **Database today:** no counter differs from its jobs except the personal account above (0 against 11), and that account has no live job.
- **Code read:** `lib/plans.ts`, `lib/entitlements.ts`, `lib/auth.ts`, `lib/data/usage.ts`, `lib/data/studio.ts`, `lib/data/types.ts`, `lib/jobs/transitions.ts`, `lib/jobs/run.ts`, `lib/actions/generate.ts`, `app/(studio)/`, `app/pricing/`, `components/pricing/`, `components/studio/`, `components/ui/top-nav.tsx`, `scripts/check-jobs.ts`, `docs/data-model.md`.
- **Package source read:** `has()` in `@clerk/shared/dist/authorization.mjs`, `CheckoutButton` in `@clerk/react/dist/experimental.mjs` (throws when signed out, or with `for="organization"` and no team open), `BillingApi.d.ts` in `@clerk/backend` 3.41.0.
- **Docs read:** https://clerk.com/docs/nextjs/guides/billing/for-b2b , https://clerk.com/docs/guides/billing/seat-limit-plans , https://clerk.com/docs/nextjs/reference/components/billing/checkout-button , https://clerk.com/docs/guides/sessions/session-tokens , https://clerk.com/docs/guides/billing/overview
- **To read before building:** in `node_modules/next/dist/docs/app/api-reference/`, `directives/use-cache.md`, `functions/cacheLife.md` and `functions/refresh.md`.
- **Skill:** `clerk-billing`. **Builds on** plans 06 (jobs), 08 (teams) and 10 (plans in one file, the charge and refund).

## Design

- **Principle:** ask one source who may do what, and make the check and the spend one step. Clerk says which plan is open, `lib/plans.ts` turns it into numbers, and one SQL statement both checks and takes the generations.
- **Data:** no new table, column or migration. One `UsageMonth` row is corrected. `lib/plans.ts` changes to:

  | | `free` | `pro` | `team` | `unpaid` (new) |
  |---|---|---|---|---|
  | `name` | Free | Pro | Team | No plan |
  | `price` | 0 | 19 | 49 | 0 |
  | `generations` | 10 | 200 | 600 | 0 |
  | `variations` | 2 | 4 | 4 | 2 |
  | `payer` | user | user | organization | organization |
  | `features` | none | `four_variations`, `full_history` | same as Pro | none |

  `unpaid` is a team without a subscription and never has a card. `FREE_HISTORY_DAYS = 30` lives here too.
- **Types:** `Caller` (who is asking) stays as it is. `Member = Caller & { plan: PlanKey }` is what `requireWorkspace()` and `getWorkspace()` return. Charging and history take a `Member`. Running, finishing, failing and refunding a job take only a `Caller`, so a plan that changes while a job runs can't affect its refund.

**Reading the plan**

1. `requireWorkspace()` reads `auth()` and passes `orgId` and `has` to `planOf()` in `lib/entitlements.ts`, the only code that decides a plan.
2. With a team open, `has({ plan: "org:team" })` gives `team`, otherwise `unpaid`. With none open, `has({ plan: "user:pro" })` gives `pro`, otherwise `free`.

**Buying**

1. `/pricing` shows each button for whoever is asking (table below).
2. [network call] The server reads Clerk's plans in the new `lib/billing.ts`, cached for an hour and with a timeout. It gives the button a plan id only if Clerk's slug, price and payer match `lib/plans.ts`. A mismatch is logged and the button says "Checkout isn't available right now", so nobody pays a price the page didn't show.
3. The button is our own `Button` inside Clerk's `<CheckoutButton planPeriod="month">`, with `for="user"` for Pro and `for="organization"` for Team. Clerk takes the payment.
4. On success the browser asks for a new session token, then refreshes the page. Continue leads to the studio.

| Who is asking | Free | Pro | Team |
|---|---|---|---|
| Signed out | Get Started, to sign up | Upgrade to Pro, to sign up and back here | Upgrade to Team, to sign up and back here |
| Personal, Free | Current plan | **Checkout** | Create team, then back here with it open |
| Personal, Pro | Get Started | Current plan, Manage subscription | Create team, then back here with it open |
| Team, unpaid, admin | Get Started | Off: "Pro is for your personal account. Switch to it in the account menu." | **Checkout** |
| Team, unpaid, member | Get Started | Off, same note | Off: "Ask a team admin to buy Team." |
| Team, paid | Get Started | Off, same note | Current plan, and Manage subscription for admins |

Someone in a personal account who already has a team also sees "Have a team? Open it from the account menu." Manage subscription is Clerk's `<SubscriptionDetailsButton>`, where a plan can be cancelled.

**Spending** (built in plan 10, now for everyone)

1. [transaction] Save the Message, retry or fill under its unique key. A repeat stops here and charges nothing.
2. In the same transaction: `UPDATE "UsageMonth" SET used = used + $cost WHERE … AND used + $cost <= $limit`. 0 rows rolls everything back. Requests that arrive together queue on that one row, so the limit can't be passed.
3. [network call] The jobs run after the commit.
4. [transaction] `fail()` moves a job to failed and, only if it changed the row, gives back its saved `cost` to the month it was charged to.

`isCharged()` is deleted. The refund depends only on the job's row, never on the plan now open.

**Variations:** the form sends `concepts`, checked with zod (2 to 4) and then against the plan. Too many is refused, not lowered. `adPrompts(request, count)` gets two more compositions. The number is part of the draft's key in the composer, so changing it is a new request.

**History:** without `full_history`, the sidebar lists chats active in the last 30 days, and one line under it says older chats come back with an upgrade. Opening an older one shows that notice instead of the chat. Sending, editing, retrying, extending, selecting and headlines are refused there too, because server actions are public.

**Studio**

- Header: a plan pill (Free, Pro, Team or No plan) and "187 generations left". Phones show the plan and the number. `/pricing` uses the same header.
- With too few left, the new-chat form and the composer say why and link to `/pricing`, and Generate is off. The server refuses either way. Messages:
  - Free: "You don't have enough generations left this month. Pro gives you 200."
  - Pro: "You don't have enough generations left. You get 200 more on the 1st."
  - Team: "Your team doesn't have enough generations left. You get 600 more on the 1st."
  - Unpaid team: "This team has no plan yet. A team admin can buy Team to start making ads."
- Under the prompt: "Makes 4 ads and uses 4 generations. About 30 seconds."
- Numbers in these texts come from `PLANS`.

**Invariants touched:** 1 (the plan is the open workspace's, from the session), 2 (every charge and refund is in the job's transaction), 3 (repeats hit a unique key before the charge), 4 (only the call that fails a job refunds it), 5 (Clerk and Cloudinary are never called inside a transaction), 9 (`concepts` and Clerk's plan list are checked with zod), 10 (the plan list has a timeout).

**Failure modes**

- Clerk's plan list can't be read: prices still show, and the buttons say checkout isn't available. The studio is unaffected.
- The browser closes right after paying: Clerk has the subscription, and the next page load or token has the plan.
- The server dies after a charge: the job is still live, and recovery completes it or fails and refunds it, as today.
- A payment fails at renewal, or a plan ends: Clerk moves them off the plan, the next token says so, and the limits follow.
- `lib/plans.ts` and Clerk drift apart: checkout closes for that plan, and `check:billing` names the difference.

**Trade-offs**

- **Our own cards with `<CheckoutButton>`,** not `<PricingTable />`. Clerk's table can't draw the design or show Pro and Team together. The cost: the component is experimental, so `@clerk/nextjs` stays pinned.
- **Token over webhook.** A webhook would copy the plan into our database, where it can be late or missed. The cost is up to a minute of delay.

## Cost

Each ad costs 1, so a prompt costs 2, 3 or 4. Edit, Background, Remove, Retry and 16:9 cost 1. Headlines, crops and downloads are free. Buying in development uses Clerk's test card, so no real money.

Tests: the add-on's 50 Image Generation credits for this month are all used (read on 2026-12-21), so no new ad can be made until it resets or is upgraded. That gives a free test of a real failure: a prompt for 4 should be charged 4, refused by Cloudinary and given back 4. One real Background on a stand-in ad then proves a paid action that succeeds, for 1 generation and about 0.23 transformation credits.

## Steps

- [x] 1. Turn on billing in Clerk's development instance for people and teams, with plans `pro` ($19, user) and `team` ($49, org) and the features `four_variations` and `full_history`. (check: read the settings back, and Clerk's test gateway is active)
- [x] 2. `lib/plans.ts`, `planOf()`, `Member`, and both functions in `lib/auth.ts`. (check: typecheck)
- [x] 3. Charge everyone, refund from the job's row alone, and correct the personal counter from 0 to 11 in one checked transaction. (check: `npm run check:jobs -- credits`, and a query showing every counter equals its jobs)
- [x] 4. 2 to 4 variations: prompts, action, both forms. (check: `npm run check:jobs -- ads`)
- [x] 5. 30 day history: sidebar, chat notice, refused writes. (check: `npm run check:jobs -- credits`)
- [x] 6. `lib/billing.ts` and `npm run check:billing`. (check: it passes, and fails when a price is changed for a moment)
- [x] 7. Pricing buttons for every row of the table, and the new card copy. (check: each state in the browser)
- [x] 8. Header, notices and messages in the studio, with their states on `/design-system`. (check: screenshots at 1440 and 390 px)
- [x] 9. Buy both plans with the test card, run the real failure and the one Background, then delete the test users and team. (check: Verification below)
- [x] 10. Update `docs/data-model.md`, close out, and propose the `AGENTS.md` lines. (check: the user approves them)

## Files

- Create: `lib/billing.ts`, `scripts/check-billing.ts`, `components/pricing/checkout-button.tsx`, `components/pricing/create-team-button.tsx`, `components/studio/usage-notice.tsx`, `components/studio/older-chat.tsx`.
- Change: `lib/plans.ts`, `lib/entitlements.ts`, `lib/auth.ts`, `lib/data/types.ts`, `lib/data/usage.ts`, `lib/data/studio.ts`, `lib/jobs/transitions.ts`, `lib/actions/generate.ts`, `app/(studio)/actions.ts`, `app/(studio)/layout.tsx`, `app/(studio)/page.tsx`, `app/(studio)/chat/[chatId]/page.tsx`, `components/pricing/plan-buttons.tsx`, `components/pricing/plan-copy.tsx`, `components/pricing/pricing-header.tsx`, `app/pricing/page.tsx`, `components/studio/new-ad-form.tsx`, `components/studio/composer.tsx`, `components/studio/studio-chat.tsx`, `components/studio/chat-sidebar.tsx`, `components/studio/chats-drawer.tsx`, `components/studio/form-state.ts`, `components/ui/top-nav.tsx`, `app/design-system/`, `scripts/check-jobs.ts`, `package.json` (one script, no new dependency), `docs/data-model.md`, `prompts/README.md`.
- Clerk: the development instance's billing settings.
- At close-out, with approval: `AGENTS.md`.

## Acceptance criteria

- WHEN a person on Free presses Upgrade to Pro THE APP SHALL open Clerk's checkout for $19 a month, and after payment show Pro and a limit of 200 without signing in again.
- WHEN an admin of an unpaid team presses Upgrade to Team THE APP SHALL open Clerk's checkout for $49 a month for that team. WHEN another member looks at the button THE APP SHALL show it off, with the reason.
- WHEN a team is unpaid THE APP SHALL let its admin invite people, and SHALL refuse every paid action in it, also for a member who has Pro themselves.
- WHEN the open workspace changes THE APP SHALL use that workspace's plan, limit and features on the next request.
- WHEN any paid action is queued THE APP SHALL take its cost once, for personal accounts and teams.
- WHEN the same request arrives twice or five times THE APP SHALL make one set of jobs and charge once.
- WHEN five different requests arrive with room for one THE APP SHALL start one and refuse four.
- WHEN a job fails THE APP SHALL give back its cost exactly once, to the month it was charged to, also if the plan changed meanwhile.
- WHEN someone asks for more variations than their plan allows THE APP SHALL refuse and charge nothing.
- WHEN a Free account opens a chat last active over 30 days ago THE APP SHALL show the notice, and WHEN it upgrades THE APP SHALL show the chat.
- WHEN the studio is open THE APP SHALL show the open workspace's plan and generations left.

## Verification

- **The principle:** `npm run check:jobs -- credits`, a new part run for Free, Pro and Team callers:
  - five different edits at once with 1 left start one, and `used` equals the limit
  - five sends of one key charge once, and so do five retries and five 16:9 presses
  - a prompt for 4 with 3 left saves nothing
  - five failures of one job refund once, also after the caller moves from Pro to Free
  - an unpaid team is refused every paid action and `used` stays 0
  - 3 variations are refused on Free
  - an old chat is hidden and refuses writes on Free, and opens on Pro
- `npm run check:jobs` (all parts), `npm run check:db`, `npm run check:billing`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npx prisma migration status` with nothing new.
- **In the browser,** with throwaway Clerk test users and a team, using card 4242 4242 4242 4242:
  1. Free to Pro: the header goes from Free and 10 to Pro and 200 without a reload by hand.
  2. That Pro user opens an unpaid team: No plan, 0 left, Generate off, and an invitation can still be sent.
  3. A direct request to the server action from there is refused too.
  4. The admin buys Team: 600 left. The other member sees it within a minute.
  5. One prompt with 4 variations, double clicked: 4 jobs and 196 left, then Cloudinary refuses them and it goes back to 200. Then one Background that succeeds: 199 left.
  6. A declined test card changes nothing.
- Screenshots of `/pricing` and the studio at 1440 and 390 px, with no sideways scroll.
- The database afterwards: every counter equals the cost of its jobs that didn't fail.

## Risks and open questions

- **Clerk Billing is in beta.** Checkout and Manage subscription are experimental components.
- **Not confirmed by the docs:** how long Clerk keeps a plan active after a failed renewal. We follow whatever `has()` says.
- **Test Team stops generating** when this ships, until its admin buys Team with the test card.
- **Someone who pays late in a month** gets a full month's limit again on the 1st. This is the calendar-month rule from the data model.
- **The two new compositions can't be seen yet,** because there are no image credits left. Look at one real prompt of 4 (about 24 credits) once they reset.
- **The image credits run out long before the plans do,** as they have this month. The free Image Generation add-on makes about 8 ads a month for the whole app, and one Pro account is sold 200. Buy a bigger add-on before selling anything for real.
- **Free accounts are easy to make,** each with 10 generations. That is a question for before going public.

## Result

A person buys Pro and a team admin buys Team in Clerk's checkout, from `/pricing`. The open workspace's plan sets the limit and features on every request, and every paid action on every plan is charged once and refunded once.

- **Limits:** `npm run check:jobs -- credits` passes on Free, Pro, Team and an unpaid team, and so do the other parts, `check:db`, `check:uploads`, `check:provider`, `check:formats` and `check:billing`.
- **Buying,** with test cards and throwaway users: Pro and 200 showed 3.6 s after paying, with no reload. A declined card changed nothing. A teammate saw Team and 600 about 5 s after the admin paid. A team whose plan had ended could buy Team again.
- **An unpaid team** could invite someone and couldn't generate, also for a member with their own Pro.
- **A plan that ends while the page is open:** the page still showed Team and 600, and the server refused the prompt.
- **A real failure:** a double-clicked prompt for 4 took 4 (196 left), Cloudinary refused it because the add-on is used up, and all 4 came back (200).
- **A real success:** a double-clicked Background took 1.
- **Old usage:** the personal account's December counter went from 0 to 11. Every counter then equalled its jobs.
- **Spent:** 1 Background, about 0.23 transformation credits. No Image Generation credits and no real money.

What differed from the plan:

- **`clerkClient()` can't be used in a cached function,** because it reads the request. `lib/billing.ts` makes its own client. Until that was fixed, checkout closed itself, as designed.
- **The phone header had no room for the plan,** so signed-in phones show the logo mark without the name.
- **The history check first gave a different answer for another user's ad** than for an unknown one. `check:jobs` caught it.
- **`lib/data/history.ts` and `lib/limit-text.ts`** were added, so the history rule and the limit messages each live once.

Not tested: a failed renewal, cancelling from Clerk's own window, and how the two new compositions look.

One-pass prompt: "Connect Clerk Billing. Read the plan with `has()` scoped as `org:team` or `user:pro` in `requireWorkspace()`, give an unpaid team a limit of 0, charge every plan with the existing conditional UPDATE, refund from the job's row alone, and sell through `CheckoutButton` only while Clerk's price matches `lib/plans.ts`."

## What we learned

What a page shows is only a hint, because a plan can end while the page is open. The refusal has to come from the server, in the same step that spends. And a refund must depend only on what was charged, never on the plan someone has now.
