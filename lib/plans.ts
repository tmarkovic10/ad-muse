// The one description of the plans: what each costs and what it allows (AGENTS.md, Cost safety).
// The pricing page draws it and the server enforces it, so what is sold is what is allowed.
// Clerk Billing owns which plan a workspace is on. Its slugs, prices and features must match these
// (npm run check:billing).

/** What Pro adds, as Clerk Billing names it. HD downloads join when they are built (prompts/11-billing.md). */
const PRO_FEATURES = ["four_variations", "full_history"] as const;

export type PlanFeature = (typeof PRO_FEATURES)[number];

export type Plan = {
  name: string;
  /** Whole US dollars per month. */
  price: number;
  /** Images made by AI each UTC calendar month. A team's members share them. */
  generations: number;
  /** The most ads one prompt can make. */
  variations: number;
  /** The most people who can use it. */
  seats: number;
  /** Who subscribes in Clerk Billing: a person, or a team (a Clerk organization). */
  payer: "user" | "organization";
  features: readonly PlanFeature[];
};

/** The plans with a card on the pricing page. */
export type SoldPlan = "free" | "pro" | "team";

/** "unpaid" is a team with no subscription. It can invite people and see its chats, but not generate. */
export type PlanKey = SoldPlan | "unpaid";

export const PLANS: Record<PlanKey, Plan> = {
  free: { name: "Free", price: 0, generations: 10, variations: 2, seats: 1, payer: "user", features: [] },
  pro: { name: "Pro", price: 19, generations: 200, variations: 4, seats: 1, payer: "user", features: PRO_FEATURES },
  team: { name: "Team", price: 49, generations: 600, variations: 4, seats: 5, payer: "organization", features: PRO_FEATURES },
  unpaid: { name: "No plan", price: 0, generations: 0, variations: 2, seats: 5, payer: "organization", features: [] },
};

/** Without full_history, chats last active longer ago than this are hidden. They are never deleted. */
export const FREE_HISTORY_DAYS = 30;

/** The fewest ads one prompt makes, on every plan. */
export const MIN_VARIATIONS = 2;
