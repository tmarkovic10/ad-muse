"use client";

import type { ReactElement } from "react";
import { useAuth } from "@clerk/nextjs";
import { CheckoutButton, SubscriptionDetailsButton } from "@clerk/nextjs/experimental";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PaidPlan } from "@/lib/billing";
import { PLANS } from "@/lib/plans";

/** The plan is in the session token, which lives 60 s. Ask for a new one so a change counts at once. */
function useNewPlan() {
  const { getToken } = useAuth();
  const router = useRouter();
  return async () => {
    await getToken({ skipCache: true });
    router.refresh();
  };
}

/**
 * Clerk's two buttons throw when nobody is signed in, or no team is open for a team's plan. That happens for a
 * moment after switching account or signing out, until the page is read again, so the button is drawn alone then.
 */
function usePayerIsOpen(plan: PaidPlan) {
  const { userId, orgId } = useAuth();
  return Boolean(PLANS[plan].payer === "organization" ? orgId : userId);
}

/** Opens Clerk's checkout: Pro for the person, Team for the open team. Draw it only when they may buy it. */
export function BuyButton({ plan, planId }: { plan: PaidPlan; planId: string }) {
  const onPaid = useNewPlan();
  const open = usePayerIsOpen(plan);
  const main = plan === "pro";
  const button = (
    <Button
      variant={main ? "action" : "secondary"}
      size="lg"
      className="relative w-full"
      iconRight={main ? <ArrowRight aria-hidden strokeWidth={1.75} className="absolute right-4 size-5" /> : undefined}
    >
      Upgrade to {PLANS[plan].name}
    </Button>
  );
  if (!open) return button;
  return (
    <CheckoutButton
      planId={planId}
      planPeriod="month"
      for={PLANS[plan].payer}
      onSubscriptionComplete={onPaid}
      newSubscriptionRedirectUrl="/"
    >
      {button}
    </CheckoutButton>
  );
}

/** Opens Clerk's window for the subscription: next payment, invoices and cancelling. The button is the child, or a wide one. */
export function ManageButton({ plan, children }: { plan: PaidPlan; children?: ReactElement }) {
  const onCancel = useNewPlan();
  const open = usePayerIsOpen(plan);
  const button = children ?? (
    <Button variant="secondary" size="lg" className="w-full">
      Manage plan
    </Button>
  );
  if (!open) return button;
  return (
    <SubscriptionDetailsButton for={PLANS[plan].payer} onSubscriptionCancel={onCancel}>
      {button}
    </SubscriptionDetailsButton>
  );
}
