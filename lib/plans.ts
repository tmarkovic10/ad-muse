// The one description of the plans: what each costs and what it allows (AGENTS.md, Cost safety).
// The pricing page draws it and lib/entitlements.ts enforces it, so what is sold is what is allowed.
// Clerk Billing will own which plan a workspace is on, and its plans must match these numbers.

/** What Pro adds, as Clerk Billing will name it. */
const PRO_FEATURES = ["four_variations", "hd_download", "full_history"] as const;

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

export type PlanKey = "free" | "pro" | "team";

export const PLANS: Record<PlanKey, Plan> = {
  free: { name: "Free", price: 0, generations: 10, variations: 2, seats: 1, payer: "user", features: [] },
  pro: { name: "Pro", price: 19, generations: 200, variations: 4, seats: 1, payer: "user", features: PRO_FEATURES },
  team: { name: "Team", price: 49, generations: 600, variations: 4, seats: 5, payer: "organization", features: PRO_FEATURES },
};
