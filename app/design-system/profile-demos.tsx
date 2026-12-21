import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { AccountPanel } from "@/components/profile/account-panel";
import { Person } from "@/components/profile/person";
import { CurrentPlan, UsageCard } from "@/components/profile/plan-cards";
import type { Profile } from "@/lib/account/clerk";
import { PLANS } from "@/lib/plans";

const person: Profile = {
  name: "Sample Person",
  email: "a.very.long.address@studio-example.com",
  initials: "SP",
  photo: null,
  hasPassword: false,
  memberSince: new Date("2026-10-04T12:00:00Z"),
  connected: [{ id: "demo-google", name: "Google" }],
};

const date = new Date("2027-01-21T12:00:00Z");

function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {children}
      <span className="font-mono text-xs uppercase text-ink-muted">{label}</span>
    </div>
  );
}

/** The profile page's cards at rest. "Manage plan" isn't here: Clerk's button needs a signed-in subscriber. */
export function ProfileDemos() {
  const { generations: limit, variations: maxVariations } = PLANS.team;
  const used = 412;
  return (
    <Panel title="Profile" id="profile">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <Cell label="no photo of their own">
          <Person profile={person} />
        </Cell>
        <Cell label="Free">
          <CurrentPlan plan="free" account="Personal" billing={null} manage={null} mayBuy />
        </Cell>
        <Cell label="Team, not an admin">
          <CurrentPlan plan="team" account="Sample Studio" billing={{ kind: "renews", date }} manage={null} mayBuy={false} />
        </Cell>
        <Cell label="Team, cancelled">
          <CurrentPlan plan="team" account="Sample Studio" billing={{ kind: "ends", date }} manage={null} mayBuy={false} />
        </Cell>
        <Cell label="Clerk gave no date">
          <CurrentPlan plan="team" account="Sample Studio" billing={null} manage={null} mayBuy={false} />
        </Cell>
        <Cell label="unpaid team, admin">
          <CurrentPlan plan="unpaid" account="Sample Studio" billing={null} manage={null} mayBuy />
        </Cell>
        <Cell label="unpaid team, not an admin">
          <CurrentPlan plan="unpaid" account="A team with a much longer name than usual" billing={null} manage={null} mayBuy={false} />
        </Cell>
        <Cell label="a team's usage">
          <UsageCard usage={{ plan: "team", used, limit, left: limit - used, maxVariations }} reset="Jan 1" team />
        </Cell>
        <Cell label="no password, Google connected">
          <AccountPanel profile={person} />
        </Cell>
      </div>
    </Panel>
  );
}
