import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { getWorkspace } from "@/lib/auth";
import { checkoutPlanId, type PaidPlan } from "@/lib/billing";
import { PLANS } from "@/lib/plans";
import { BuyButton, ManageButton } from "./checkout-button";
import { CreateTeamButton } from "./create-team-button";

// The three buttons on /pricing, for whoever is asking (the table in prompts/11-billing.md). What is
// drawn here is only a hint: Clerk checks who may buy, and the server checks every plan again.

const noteId = (plan: PaidPlan) => `plan-${plan}-note`;

/** A button with a line under it, kept when empty so the three buttons sit at the same height. */
function WithNote({ id, note, children }: { id?: string; note?: string; children: ReactNode }) {
  return (
    <>
      {children}
      <p id={id} aria-hidden={note ? undefined : true} className={`mt-3 text-center text-sm text-ink-muted lg:min-h-15 ${note ? "" : "max-lg:hidden"}`}>
        {note}
      </p>
    </>
  );
}

/** Free's link. Signed out it opens sign up, which is also what shows until the session is read. */
export function StartLink({ href = "/sign-up" }: { href?: "/" | "/sign-up" }) {
  return (
    <WithNote>
      <Link href={href} className={buttonClasses({ variant: "secondary", size: "lg", className: "w-full" })}>
        Get Started
      </Link>
    </WithNote>
  );
}

/** Free's button for whoever is asking. */
export async function FreeButton() {
  const member = await getWorkspace();
  if (member?.plan === "free") return <WithNote><CurrentPlan /></WithNote>;
  return <StartLink href={member ? "/" : "/sign-up"} />;
}

function CurrentPlan() {
  return (
    <Button variant="secondary" size="lg" disabled className="w-full">
      Current plan
    </Button>
  );
}

/** The button's place while the session is read, and when it can't be used. */
export function UpgradeOff({ plan, note }: { plan: PaidPlan; note?: string }) {
  return (
    <WithNote id={noteId(plan)} note={note}>
      <Button variant={plan === "pro" ? "action" : "secondary"} size="lg" disabled aria-describedby={note ? noteId(plan) : undefined} className="w-full">
        Upgrade to {PLANS[plan].name}
      </Button>
    </WithNote>
  );
}

/** Signed out: make an account first, then come back here to buy. */
function SignUpToBuy({ plan }: { plan: PaidPlan }) {
  const main = plan === "pro";
  return (
    <WithNote>
      <Link
        href="/sign-up?redirect_url=/pricing"
        className={buttonClasses({ variant: main ? "action" : "secondary", size: "lg", className: "relative w-full" })}
      >
        Upgrade to {PLANS[plan].name}
        {main ? <ArrowRight aria-hidden strokeWidth={1.75} className="absolute right-4 size-5" /> : null}
      </Link>
    </WithNote>
  );
}

async function Buy({ plan }: { plan: PaidPlan }) {
  const planId = await checkoutPlanId(plan);
  if (!planId) return <UpgradeOff plan={plan} note="Checkout isn't available right now." />;
  return <WithNote><BuyButton plan={plan} planId={planId} /></WithNote>;
}

/** Pro is bought by a person, for their personal account. */
export async function ProButton() {
  const member = await getWorkspace();
  if (!member) return <SignUpToBuy plan="pro" />;
  if (member.plan === "pro") return <WithNote note="This is your current plan."><ManageButton plan="pro" /></WithNote>;
  if (member.plan === "free") return <Buy plan="pro" />;
  return <UpgradeOff plan="pro" note="Pro is for your personal account. Switch to it in the account menu." />;
}

/** Team is bought by an admin, for the team that is open. */
export async function TeamButton() {
  const member = await getWorkspace();
  if (!member) return <SignUpToBuy plan="team" />;
  if (member.workspaceId === member.userId) {
    return (
      <WithNote id={noteId("team")} note="Then buy Team for it. Have a team already? Open it from the account menu.">
        <CreateTeamButton noteId={noteId("team")} />
      </WithNote>
    );
  }
  if (member.plan === "team") {
    return <WithNote note="This is your team's current plan.">{member.isAdmin ? <ManageButton plan="team" /> : <CurrentPlan />}</WithNote>;
  }
  return member.isAdmin ? <Buy plan="team" /> : <UpgradeOff plan="team" note="Ask a team admin to buy Team." />;
}
