// What each card says. Every price and limit comes from lib/plans.ts.

import type { ReactNode } from "react";
import { FREE_HISTORY_DAYS, PLANS, type SoldPlan } from "@/lib/plans";

const { free, pro, team } = PLANS;

/** The number leads each line, as in the design. */
const count = (n: number) => <strong className="font-semibold">{n.toLocaleString("en-US")}</strong>;

export const PLAN_COPY: Record<SoldPlan, { line: string; includes: ReactNode[] }> = {
  free: {
    line: "Try AdMuse and create stunning ads.",
    includes: [
      <>{count(free.generations)} generations / month</>,
      <>{count(free.variations)} variations per prompt</>,
      <>Chats from the last {count(FREE_HISTORY_DAYS)} days</>,
      "Downloads in 1:1, 4:5 and 16:9",
    ],
  },
  pro: {
    line: "Unlock the full power of AdMuse for creators and businesses.",
    includes: [
      <>{count(pro.generations)} generations / month</>,
      <>{count(pro.variations)} variations per prompt</>,
      "Full chat history",
    ],
  },
  team: {
    line: `One shared plan for up to ${team.seats} people.`,
    includes: [
      <>{count(team.generations)} generations / month, shared</>,
      <>Up to {count(team.seats)} people</>,
      `Everything in ${pro.name}`,
    ],
  },
};
