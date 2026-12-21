// npm run check:billing
// Proves Clerk sells exactly what lib/plans.ts says: the same plans, prices, payers and features
// (prompts/11-billing.md). It only reads.

import "dotenv/config";
import { createClerkClient } from "@clerk/nextjs/server";
import { priceProblem, readClerkPlans } from "../lib/billing";
import { planOf } from "../lib/entitlements";
import { PLANS } from "../lib/plans";

let failures = 0;

function report(ok: boolean, label: string, detail: unknown = "") {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` (${String(detail)})` : ""}`);
}

async function main() {
  const plans = await readClerkPlans(createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY }));
  for (const key of ["pro", "team"] as const) {
    const plan = plans.find((p) => p.slug === key);
    const problem = priceProblem(key, plan);
    report(problem === null, `${PLANS[key].name} costs $${PLANS[key].price} a month and is paid for by the right payer`, problem);
    const features = plan?.features.map((f) => f.slug).sort().join();
    report(features === [...PLANS[key].features].sort().join(), `and has the same features`, features);
  }
  const paid = plans.filter((p) => (p.fee?.amount ?? 0) > 0).map((p) => p.slug).sort().join();
  report(paid === "pro,team", "Clerk sells no other plan", paid);

  // What Clerk's has() answers for each session.
  const session = (...held: string[]) => (check: { plan: string }) => held.includes(check.plan);
  report(planOf({ orgId: null, has: session() }) === "free", "a person without a subscription is on Free");
  report(planOf({ orgId: null, has: session("user:pro") }) === "pro", "a person who bought Pro is on Pro");
  report(planOf({ orgId: "org_1", has: session("user:pro") }) === "unpaid", "their own Pro does nothing in a team that hasn't paid");
  report(planOf({ orgId: "org_1", has: session("org:team") }) === "team", "a team that bought Team is on Team");
}

main()
  .then(() => {
    console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
    if (failures > 0) process.exitCode = 1;
  })
  .catch((error: unknown) => {
    console.error("Couldn't read Clerk's plans:", error instanceof Error ? error.message : "unknown error");
    process.exitCode = 1;
  });
