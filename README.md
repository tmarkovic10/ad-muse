# AdMuse

**An AI product ad studio.** Upload a product photo, describe the ad you want, and get 2 to 4 variations. Refine one by chatting, add a headline, resize it and download it.

AdMuse is a full-stack SaaS app with teams, subscriptions, usage limits and a job queue for slow, paid AI work.

![The AdMuse studio: recent chats on the left, the conversation in the middle, and the selected ad on the right](docs/images/studio.png)

*The studio, shown with sample data.*

## Highlights

- **Safe usage billing.** Generations are charged in the same database transaction that queues the job, and refunded in the one that fails it. Double clicks, retries and simultaneous requests can't charge twice or go over the limit.
- **Crash recovery.** A Postgres table is both the job queue and the ledger. If the server dies mid-generation, the finished image is found and used, not paid for again.
- **Workspace isolation.** Every read and write is scoped to the open account or team. Composite foreign keys also make Postgres refuse rows that cross workspaces.
- **Private images.** Every photo and ad is stored privately, and the browser only gets URLs signed by the server.
- **Checks against real services.** Seven scripts test races, repeats, crashes and access from other users against the real database, Cloudinary and Clerk.

## Features

- **Generate** 2 to 4 ads from one product photo and a prompt
- **Edit by chat**, replace the background, or remove an object, with every version kept
- **Headlines** in a band under the photo, so they never cover the product
- **Resize** to 1:1, 4:5 or 16:9, where AI extends the picture for 16:9
- **Download** as JPG
- **Teams** with invitations, roles, shared chats and one shared pool of generations
- **Subscriptions** with checkout, plan changes and cancellation
- **Saved chats**, plus chat and account deletion that also removes the stored files

| Plan | Price per month | AI images per month | Variations per prompt | People |
|---|---|---|---|---|
| Free | $0 | 10 | 2 | 1 |
| Pro | $19 | 200 | up to 4 | 1 |
| Team | $49 | 600, shared | up to 4 | up to 5 |

## Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions, Cache Components), React 19 |
| Language | TypeScript, with Zod validation at the boundaries |
| Styling | Tailwind CSS 4, with a custom design system |
| Database | PostgreSQL with Prisma ORM 8 (release candidate) |
| Auth and teams | Clerk and Clerk Organizations |
| Payments | Clerk Billing |
| AI and images | Cloudinary Image Generation, generative effects and signed delivery |

## How a generation works

```mermaid
sequenceDiagram
  actor User
  participant App as Next.js server
  participant DB as Postgres
  participant AI as Cloudinary

  User->>AI: Upload photo with server-signed params
  User->>App: Send prompt
  App->>AI: Confirm the uploaded file
  App->>DB: One transaction: save message, queue jobs, charge
  App-->>User: Open the chat
  App->>DB: Claim job (queued to running)
  App->>AI: Start image and check until done
  alt Image is ready
    App->>DB: Save the ad, mark succeeded
  else Failed or timed out
    App->>DB: Mark failed and refund, in one transaction
  end
  User->>App: Poll for status every 2 s
```

## Engineering decisions

| Problem | Solution |
|---|---|
| Two requests spend the last generation at once | The limit check and the charge are a single conditional `UPDATE`. |
| A user double-clicks or retries | Each request has an idempotency key that is unique per workspace. A repeat returns the existing job. |
| Two processes pick up the same job | Status changes are compare-and-set and only move forward. |
| The AI provider is slow or doesn't answer | No transaction stays open during a network call, and every external call has a timeout. |
| It isn't clear whether a paid request started | It is never sent again. The app looks for the result at an ID derived from the job, then completes or refunds. |
| Account deletion fails halfway | Each step can be repeated and the login is deleted last, so the user can press Delete again to finish. |

The full schema, diagram and trade-offs are in [docs/data-model.md](docs/data-model.md).

## Checks

| Command | What it proves |
|---|---|
| `npm run check:db` | Postgres refuses cross-workspace rows, invalid values and duplicate keys |
| `npm run check:jobs` | Jobs and charges survive races, repeats, other users and crashes |
| `npm run check:delete` | A chat or account deletion can stop after any step and be finished |
| `npm run check:uploads` | Cloudinary refuses unsigned access and access from another user |
| `npm run check:provider` | The image API refuses bad requests |
| `npm run check:formats` | Headlines, crops and downloads are drawn correctly |
| `npm run check:billing` | Clerk's plans, prices and features match the code |

These use the services set in `.env`, so point them at development accounts. None of them generate AI images.

## Run it locally

You need Node.js 24, a PostgreSQL database, and Clerk and Cloudinary accounts.

1. Install the packages and create your environment file.

   ```bash
   git clone https://github.com/tmarkovic10/ad-muse.git
   cd ad-muse
   npm install
   cp .env.example .env
   ```

2. Fill in `.env` with your Clerk keys, Cloudinary keys and database URL.
3. In Clerk, turn on Organizations and Billing, and create the `pro` and `team` plans from [lib/plans.ts](lib/plans.ts).
4. In Cloudinary, activate the Image Generation add-on. It has its own quota, and each ad uses credits.
5. Create the tables and start the app.

   ```bash
   npx prisma db migrate
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000). In development, `/design-system` shows every UI component and its states.

## Project structure

```text
app/           Pages, server actions and API routes
components/    UI primitives, studio, pricing and profile
lib/
  data/        Database queries, scoped by workspace
  jobs/        Job queue, status changes and recovery
  cloudinary/  Uploads, generation, effects and signed URLs
  actions/     What each studio action asks for and costs
prisma/        Database contract, client and seed
migrations/    Committed database migrations
scripts/       The checks listed above
prompts/       The plan and result of each feature
docs/          Data model
```

## How it was built

I built AdMuse with Claude Code, one planned feature at a time. Each plan covers the scope, design, failure cases and checks, and ends with what was learned. The 12 plans are in [prompts/](prompts/README.md), and the project's rules and design invariants are in [AGENTS.md](AGENTS.md).

## Status

All 12 planned features are built. Billing runs on Clerk's test gateway, so no real payments are taken, and there is no public demo yet. Next up are a background sweeper for abandoned jobs and HD downloads.
