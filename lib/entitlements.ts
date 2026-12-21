// What the open workspace may do. The only code that decides a plan (AGENTS.md, Plans).

import type { Caller } from "@/lib/data/types";
import type { PlanKey } from "@/lib/plans";

/**
 * Until Clerk Billing is built, every team is on Team and every personal account is on Free
 * (prompts/10-pricing.md). Billing replaces this rule with has().
 */
export function planFor({ userId, workspaceId }: Caller): PlanKey {
  return workspaceId === userId ? "free" : "team";
}

/** Teams draw from their pool now. Personal accounts aren't counted until billing. */
export function isCharged(caller: Caller): boolean {
  return planFor(caller) === "team";
}
