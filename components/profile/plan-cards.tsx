import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Calendar, Layers, RotateCcw } from "lucide-react";
import { ManageButton } from "@/components/pricing/checkout-button";
import { Button, buttonClasses } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Panel } from "@/components/ui/panel";
import { Pill } from "@/components/ui/pill";
import { formatDay } from "@/components/studio/format";
import type { BillingDate } from "@/lib/account/clerk";
import type { PaidPlan } from "@/lib/billing";
import type { Usage } from "@/lib/data/types";
import { PLANS, type PlanKey } from "@/lib/plans";

const icon = { "aria-hidden": true, strokeWidth: 1.5, className: "size-9 shrink-0" } as const;
const arrow = <ArrowRight aria-hidden strokeWidth={1.75} className="size-4.5" />;
/** Side by side with a line between them, and stacked on phones. */
const row = "grid gap-5 max-md:divide-y max-md:divide-line-soft max-md:[&>*:not(:last-child)]:pb-5 md:items-center md:divide-x md:divide-line md:[&>*:not(:first-child)]:pl-8";

function Fact({ icon, label, value, note }: { icon: ReactNode; label?: string; value: string; note?: string }) {
  return (
    <div className="flex items-center gap-5">
      {icon}
      <div className="min-w-0">
        {label ? <p className="text-sm">{label}</p> : null}
        <p className="font-display text-h2 font-bold tabular-nums">{value}</p>
        {note ? <p className="text-sm">{note}</p> : null}
      </div>
    </div>
  );
}

type PlanCardProps = {
  plan: PlanKey;
  /** "Personal", or the open team's name. */
  account: string;
  billing: BillingDate | null;
  /** The paid plan they may manage. Null on Free, and for a member who isn't an admin. */
  manage: PaidPlan | null;
  /** False for a team member who isn't an admin. */
  mayBuy: boolean;
};

/** The open account's plan, when it is next paid for, and the way to Clerk's subscription window. */
export function CurrentPlan({ plan, account, billing, manage, mayBuy }: PlanCardProps) {
  const paid = PLANS[plan].price > 0;
  return (
    <Panel variant="outlined" aria-label="Your plan">
      <div className={cx(row, "md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]")}>
        <div className="min-w-0">
          <Pill variant={paid ? "pro" : "free"}>{PLANS[plan].name}</Pill>
          <p className="mt-2 truncate">
            Your current plan <span className="text-ink-muted">· {account}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-5">
          {paid ? (
            <Fact icon={<Calendar {...icon} />} label={billing?.kind === "ends" ? "Ends on" : "Next billing date"} value={billing ? formatDay(billing.date) : "Not available right now"} />
          ) : (
            <Fact icon={<Calendar {...icon} />} value={plan === "unpaid" ? "No plan yet" : "No billing"} />
          )}
          {manage ? (
            <ManageButton plan={manage}>
              <Button variant="action" iconRight={arrow} className="max-md:w-full">
                Manage plan
              </Button>
            </ManageButton>
          ) : mayBuy ? (
            <Link href="/pricing" className={buttonClasses({ variant: "action", className: "max-md:w-full" })}>
              See plans
              {arrow}
            </Link>
          ) : (
            <p className="text-sm text-ink-muted">A team admin manages this plan.</p>
          )}
        </div>
      </div>
    </Panel>
  );
}

/** This month's generations: used, left, and when they start again. */
export function UsageCard({ usage, reset, team }: { usage: Usage; reset: string; team: boolean }) {
  return (
    <Panel variant="outlined" aria-label="Usage">
      <div className={cx(row, "md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,0.9fr)]")}>
        <div>
          <h2 className="font-display text-h2 font-bold">Usage</h2>
          <p className="mt-1 text-sm">{team ? "Your team's monthly usage" : "Your monthly generation usage"}</p>
        </div>
        <Fact icon={<Layers {...icon} />} value={String(usage.used)} note={`of ${usage.limit} generations used`} />
        <Fact icon={<RotateCcw {...icon} />} value={String(usage.left)} note={`left, resets ${reset}`} />
      </div>
    </Panel>
  );
}
