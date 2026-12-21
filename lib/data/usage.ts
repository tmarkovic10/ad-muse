// The generations a workspace has used this month, in its one UsageMonth row. A team's members share
// theirs. Both functions run inside the transaction that writes the jobs they pay for (invariant 2).

import { isCharged, planFor } from "@/lib/entitlements";
import type { Caller } from "@/lib/data/types";
import { PLANS } from "@/lib/plans";
import type { db } from "@/prisma/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Fewer generations are left than the request costs. Throwing it rolls the whole request back. */
export class LimitReached extends Error {}

/**
 * Takes a request's whole cost, or throws LimitReached. The check and the change are one statement, so
 * two teammates can't both take the last generation. The month's row must already exist.
 */
export async function charge(tx: Tx, caller: Caller, month: string, cost: number): Promise<void> {
  if (!isCharged(caller)) return;
  const limit = PLANS[planFor(caller)].generations;
  const { affectedRows } = await tx.execute(
    tx.raw.sql`UPDATE "UsageMonth" SET used = used + ${cost}::int
      WHERE "workspaceId" = ${caller.workspaceId}::text AND month = ${month}::date AND used + ${cost}::int <= ${limit}::int`
      .affectedCount()
      .build(),
  );
  if (affectedRows === 0) throw new LimitReached();
}

/** Gives a failed job's cost back to the month it was charged to. */
export async function refund(tx: Tx, caller: Caller, month: string, cost: number): Promise<void> {
  if (!isCharged(caller)) return;
  await tx.execute(
    tx.raw.sql`UPDATE "UsageMonth" SET used = used - ${cost}::int
      WHERE "workspaceId" = ${caller.workspaceId}::text AND month = ${month}::date`
      .affectedCount()
      .build(),
  );
}
