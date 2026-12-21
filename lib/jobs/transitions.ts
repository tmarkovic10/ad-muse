// Every change to a Generation row (docs/data-model.md §4). Status only moves forward, and each
// move is a compare and set: 0 rows changed means someone else did it (invariant 4). Rows are found by
// workspace, so any teammate can retry or settle a job.
// Nothing here calls the network (invariant 5), and nothing is charged until billing is built.

import { EDIT_COST, type EditAction } from "@/lib/actions/edit";
import { AD_COST, adPrompts } from "@/lib/actions/generate";
import type { StoredResult } from "@/lib/cloudinary/generation";
import type { Caller } from "@/lib/data/types";
import { or } from "@prisma/orm-postgres/orm-client";
import { db } from "@/prisma/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const UNIQUE_VIOLATION = "23505";

export function isUniqueViolation(error: unknown) {
  return (error as { sqlState?: string } | null)?.sqlState === UNIQUE_VIOLATION;
}

export class AccountDeleted extends Error {}

/** The first day of this UTC calendar month, as Postgres's date ("2026-12-01"). */
export function currentMonth(now = new Date()) {
  return `${now.toISOString().slice(0, 7)}-01`;
}

/** Creates the user's row on their first write, and refuses one whose account is being deleted. */
export async function requireLiveUser(tx: Tx, userId: string) {
  await tx.orm.public.User.upsert({ create: { id: userId }, update: {} });
  const user = await tx.orm.public.User.where({ id: userId }).select("deletedAt").first();
  if (!user || user.deletedAt) throw new AccountDeleted();
}

/** A job needs its month's row to exist (a foreign key). used stays as it is. */
async function openMonth(tx: Tx, workspaceId: string) {
  const month = currentMonth();
  await tx.orm.public.UsageMonth.upsert({ create: { workspaceId, month, used: 0 }, update: {} });
  return month;
}

/** The key of the one retry a failed job can have. It names the job it replaces. */
export function retryKey(failedId: string) {
  return `${failedId}:retry`;
}

/** The failed job a retry replaces, or null when the job isn't a retry. */
export function retriedId(idempotencyKey: string): string | null {
  return idempotencyKey.endsWith(":retry") ? idempotencyKey.slice(0, -":retry".length) : null;
}

/** One job per place in the message, the newest attempt in the first attempt's place. */
export function currentAttempts<T extends { id: string; idempotencyKey: string }>(jobs: T[]): T[] {
  const retries = new Map(jobs.flatMap((job) => {
    const failed = retriedId(job.idempotencyKey);
    return failed ? [[failed, job] as const] : [];
  }));
  return jobs
    .filter((job) => retriedId(job.idempotencyKey) === null)
    .sort((a, b) => a.idempotencyKey.localeCompare(b.idempotencyKey, "en", { numeric: true }))
    .map((first) => {
      let newest = first;
      for (let next = retries.get(newest.id); next; next = retries.get(newest.id)) newest = next;
      return newest;
    });
}

/** Queues a message's ads, inside the transaction that saves the message. Returns the job ids. */
export async function queueAds(
  tx: Tx,
  message: { id: string; chatId: string; userId: string; workspaceId: string; text: string; idempotencyKey: string },
  photoId: string,
): Promise<string[]> {
  const usageMonth = await openMonth(tx, message.workspaceId);
  const ids: string[] = [];
  for (const [index, prompt] of adPrompts(message.text).entries()) {
    const job = await tx.orm.public.Generation.create({
      chatId: message.chatId,
      userId: message.userId,
    workspaceId: message.workspaceId,
      messageId: message.id,
      action: "generate",
      sourceAssetId: photoId,
      status: "queued",
      cost: AD_COST,
      usageMonth,
      idempotencyKey: `${message.idempotencyKey}:${index + 1}`,
      prompt,
    });
    ids.push(job.id);
  }
  return ids;
}

/** Queues one edit of one ad, inside the transaction that saves its message. Returns the job id. */
export async function queueEdit(
  tx: Tx,
  message: { id: string; chatId: string; userId: string; workspaceId: string; idempotencyKey: string },
  edit: { action: EditAction; sourceAssetId: string; prompt: string; direction: string | null },
): Promise<string> {
  const usageMonth = await openMonth(tx, message.workspaceId);
  const job = await tx.orm.public.Generation.create({
    chatId: message.chatId,
    userId: message.userId,
    workspaceId: message.workspaceId,
    messageId: message.id,
    ...edit,
    status: "queued",
    cost: EDIT_COST,
    usageMonth,
    idempotencyKey: `${message.idempotencyKey}:1`,
  });
  return job.id;
}

/** The jobs a message asked for. A fill or an upscale has no message to show a retry in. */
const RETRYABLE = ["generate", "edit", "background", "remove"] as const;

export type RetryResult = { ok: true; jobId: string | null } | { ok: false; error: "not_found" | "account_deleted" };

/**
 * Queues one new job in place of a failed one, which stays as it is. jobId is null when the
 * retry already exists, so pressing twice, or two teammates pressing, starts one. Not yours, unknown and not failed look the same.
 */
export async function queueRetry(caller: Caller, failedId: string): Promise<RetryResult> {
  const { userId, workspaceId } = caller;
  try {
    return await db.transaction(async (tx): Promise<RetryResult> => {
      const failed = await tx.orm.public.Generation.where({ id: failedId, workspaceId, status: "failed" })
        .where((job) => job.action.in([...RETRYABLE]))
        .include("message", (message) => message.select("text"))
        .first();
      if (!failed) return { ok: false, error: "not_found" };
      await requireLiveUser(tx, userId);
      const usageMonth = await openMonth(tx, workspaceId);
      const job = await tx.orm.public.Generation.create({
        chatId: failed.chatId,
        userId,
        workspaceId,
        messageId: failed.messageId,
        action: failed.action,
        sourceAssetId: failed.sourceAssetId,
        status: "queued",
        cost: failed.cost,
        usageMonth,
        idempotencyKey: retryKey(failed.id),
        // Sample rows have no saved prompt, so build it from their message.
        prompt: failed.prompt ?? adPrompts(failed.message?.text ?? "A clean studio ad.")[0],
        direction: failed.direction,
      });
      await tx.orm.public.Chat.where({ id: failed.chatId, workspaceId }).updateAll({ updatedAt: new Date() });
      return { ok: true, jobId: job.id };
    });
  } catch (error) {
    if (error instanceof AccountDeleted) return { ok: false, error: "account_deleted" };
    if (isUniqueViolation(error)) return { ok: true, jobId: null };
    throw error;
  }
}

/** queued → running. False means someone else has it, or the account that asked for it is being deleted. */
export async function claim(caller: Caller, jobId: string): Promise<boolean> {
  const { workspaceId } = caller;
  return db.transaction(async (tx) => {
    const job = await tx.orm.public.Generation.where({ id: jobId, workspaceId }).select("userId").first();
    const user = job && (await tx.orm.public.User.where({ id: job.userId }).select("deletedAt").first());
    if (!user || user.deletedAt) return false;
    const changed = await tx.orm.public.Generation.where({ id: jobId, workspaceId, status: "queued" }).updateAndCount({
      status: "running",
      startedAt: new Date(),
    });
    return changed === 1;
  });
}

export async function saveTask(caller: Caller, jobId: string, providerTaskId: string) {
  await db.orm.public.Generation.where({ id: jobId, workspaceId: caller.workspaceId, status: "running" }).updateAll({ providerTaskId });
}

/**
 * running → succeeded, with its image row. It is selected only if the chat still shows the image
 * it was made from, or nothing. A pick the user made meanwhile stays.
 */
export async function complete(caller: Caller, jobId: string, result: StoredResult): Promise<boolean> {
  const { workspaceId } = caller;
  return db.transaction(async (tx) => {
    const changed = await tx.orm.public.Generation.where({ id: jobId, workspaceId, status: "running" }).updateAndCount({
      status: "succeeded",
      finishedAt: new Date(),
    });
    if (changed === 0) return false;
    const job = await tx.orm.public.Generation.where({ id: jobId, workspaceId })
      .select("chatId", "sourceAssetId", "userId")
      .firstOrThrow();
    const asset = await tx.orm.public.Asset.create({
      chatId: job.chatId,
      workspaceId,
      userId: job.userId,
      kind: "result",
      parentId: job.sourceAssetId,
      generationId: jobId,
      ...result,
    });
    await tx.orm.public.Chat.where({ id: job.chatId, workspaceId })
      .where((chat) => or(chat.selectedAssetId.isNull(), chat.selectedAssetId.eq(job.sourceAssetId)))
      .updateAll({ selectedAssetId: asset.id });
    return true;
  });
}

/** queued or running → failed, with the reason the user sees. */
export async function fail(caller: Caller, jobId: string, reason: string): Promise<boolean> {
  const changed = await db.orm.public.Generation.where({ id: jobId, workspaceId: caller.workspaceId })
    .where((job) => job.status.in(["queued", "running"]))
    .updateAndCount({ status: "failed", error: reason, finishedAt: new Date() });
  return changed === 1;
}
