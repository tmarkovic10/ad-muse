"use client";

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

/** Opens Clerk's checkout: Pro for the person, Team for the open team. Draw it only when they may buy it. */
export function BuyButton({ plan, planId }: { plan: PaidPlan; planId: string }) {
  const onPaid = useNewPlan();
  const main = plan === "pro";
  return (
    <CheckoutButton
      planId={planId}
      planPeriod="month"
      for={PLANS[plan].payer}
      onSubscriptionComplete={onPaid}
      newSubscriptionRedirectUrl="/"
    >
      <Button
        variant={main ? "action" : "secondary"}
        size="lg"
        className="relative w-full"
        iconRight={main ? <ArrowRight aria-hidden strokeWidth={1.75} className="absolute right-4 size-5" /> : undefined}
      >
        Upgrade to {PLANS[plan].name}
      </Button>
    </CheckoutButton>
  );
}

/** Clerk's window for the subscription: next payment, invoices and cancelling. */
export function ManageButton({ plan }: { plan: PaidPlan }) {
  const onCancel = useNewPlan();
  return (
    <SubscriptionDetailsButton for={PLANS[plan].payer} onSubscriptionCancel={onCancel}>
      <Button variant="secondary" size="lg" className="w-full">
        Manage plan
      </Button>
    </SubscriptionDetailsButton>
  );
}
