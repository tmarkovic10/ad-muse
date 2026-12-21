import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Glow } from "@/components/ui/glow";
import { Panel } from "@/components/ui/panel";
import { Pill } from "@/components/ui/pill";
import { PLANS, type SoldPlan } from "@/lib/plans";
import { PLAN_COPY } from "./plan-copy";

type PlanCardProps = {
  plan: SoldPlan;
  /** The button, and a note under it. */
  children: ReactNode;
};

/** One plan: its price, what it includes, and its button at the bottom so the three line up. */
export function PlanCard({ plan, children }: PlanCardProps) {
  const { name, price } = PLANS[plan];
  const { line, includes } = PLAN_COPY[plan];
  const titleId = `plan-${plan}`;

  return (
    <Panel variant="outlined" aria-labelledby={titleId} className="relative flex flex-col overflow-hidden">
      {plan === "pro" ? <Glow className="-right-16 top-8 h-10 w-72 rotate-50" /> : null}
      <h2 id={titleId} className="relative mt-2">
        <Pill variant={plan === "free" ? "free" : "pro"}>{name}</Pill>
      </h2>
      <p className="relative mt-8 flex items-baseline gap-2">
        <span className="font-display text-display-md">${price}</span>
        <span>/ month</span>
      </p>
      <p className="mt-4 lg:min-h-18">{line}</p>
      <hr className="my-6 border-line-soft" />
      <ul className="mb-8 flex flex-col gap-4">
        {includes.map((item, i) => (
          <li key={i} className="flex gap-3">
            <Check aria-hidden strokeWidth={1.75} className="mt-0.5 size-5 shrink-0" />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto">{children}</div>
    </Panel>
  );
}
