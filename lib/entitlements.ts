// What the open workspace may do. The only code that decides a plan (AGENTS.md, Plans).

import { PLANS, type PlanFeature, type PlanKey } from "@/lib/plans";

type Session = {
  orgId: string | null | undefined;
  /** Clerk's check. It reads the signed session token, so it makes no request. */
  has: (check: { plan: `org:${string}` | `user:${string}` }) => boolean;
};

/**
 * The plan of whatever is open: the team's when one is, otherwise the person's. The "org:" and "user:"
 * scopes matter, because without one Clerk's has() matches a team's or a person's plan alike.
 */
export function planOf({ orgId, has }: Session): PlanKey {
  if (orgId) return has({ plan: "org:team" }) ? "team" : "unpaid";
  return has({ plan: "user:pro" }) ? "pro" : "free";
}

export function hasFeature(plan: PlanKey, feature: PlanFeature): boolean {
  return PLANS[plan].features.includes(feature);
}
