// What each plan allows each UTC calendar month (AGENTS.md, Cost safety).
// Clerk Billing owns which plan a user is on. Until billing is built, every user reads as Free.

export const PLANS = {
  free: { generations: 10, variations: 2 },
  pro: { generations: 200, variations: 4 },
} as const;

export type PlanKey = keyof typeof PLANS;
