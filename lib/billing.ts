// Which Clerk plan an Upgrade button may sell (prompts/11-billing.md). Clerk takes the payment and
// owns the subscription. This only finds the plan's id, and only while Clerk's price is the page's price.

import { createClerkClient } from "@clerk/nextjs/server";
import { cacheLife } from "next/cache";
import { z } from "zod";
import { PLANS } from "@/lib/plans";
import { withTimeout } from "@/lib/timeout";

const TIMEOUT_MS = 5_000;

const ClerkPlan = z.object({
  id: z.string().startsWith("cplan_"),
  slug: z.string(),
  forPayerType: z.enum(["user", "org"]),
  fee: z.object({ amount: z.number(), currency: z.string() }).nullable(),
  features: z.array(z.object({ slug: z.string() })),
});

export type PaidPlan = "pro" | "team";

/** Clerk's plans, as they are now. The check script reads them too. */
export async function readClerkPlans(client: Pick<ReturnType<typeof createClerkClient>, "billing">) {
  const lists = await withTimeout(
    Promise.all([
      client.billing.getPlanList({ payerType: "user", limit: 100 }),
      client.billing.getPlanList({ payerType: "org", limit: 100 }),
    ]),
    TIMEOUT_MS,
  );
  return z.array(ClerkPlan).parse(lists.flatMap(({ data }) => data));
}

/** How Clerk's plan differs from ours in what is charged, and to whom. Null when it is the same. */
export function priceProblem(plan: PaidPlan, clerk: z.infer<typeof ClerkPlan> | undefined): string | null {
  const { price, payer } = PLANS[plan];
  if (!clerk) return `Clerk has no plan "${plan}"`;
  if (clerk.forPayerType !== (payer === "organization" ? "org" : "user")) return `Clerk sells "${plan}" to the wrong payer`;
  if (clerk.fee?.amount !== price * 100 || clerk.fee.currency.toLowerCase() !== "usd") {
    return `Clerk charges ${clerk.fee?.amount} ${clerk.fee?.currency} cents for "${plan}", not ${price * 100} usd`;
  }
  return null;
}

async function cachedPlans() {
  "use cache";
  cacheLife("hours");
  // Not clerkClient(), which reads the request, and a cached function can't.
  return readClerkPlans(createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY }));
}

/** The id Clerk's checkout needs, or null when it can't be sold right now. */
export async function checkoutPlanId(plan: PaidPlan): Promise<string | null> {
  try {
    const found = (await cachedPlans()).find((p) => p.slug === plan);
    const problem = priceProblem(plan, found);
    if (problem) console.error("Checkout is closed:", problem);
    return problem ? null : (found?.id ?? null);
  } catch (error) {
    console.error("Couldn't read Clerk's plans:", error instanceof Error ? error.message : "unknown error");
    return null;
  }
}
