// What to say when a workspace has too few generations left. The server's refusal and the studio's
// notice use the same words, and every number comes from lib/plans.ts.

import { PLANS, type PlanKey } from "@/lib/plans";

export function limitText(plan: PlanKey): string {
  const { pro, team } = PLANS;
  switch (plan) {
    case "free":
      return `You don't have enough generations left this month. Pro gives you ${pro.generations}.`;
    case "pro":
      return `You don't have enough generations left. You get ${pro.generations} more on the 1st.`;
    case "team":
      return `Your team doesn't have enough generations left. You get ${team.generations} more on the 1st.`;
    case "unpaid":
      return "This team has no plan yet. A team admin can buy Team to start making ads.";
  }
}
