// Every change to a Generation row (docs/data-model.md §4). Status only moves forward, and each
// move is a compare and set: 0 rows changed means someone else did it (invariant 4). Rows are found by
// workspace, so any teammate can retry or settle a job.
// Nothing here calls the network (invariant 5). Jobs are charged in the transaction that queues them
// and refunded in the one that fails them (prompts/10-pricing.md, prompts/11-billing.md).

import { EDIT_COST, type EditAction } from "@/lib/actions/edit";
import { FILL_COST, FILL_STEP } from "@/lib/actions/fill";
import { AD_COST, adPrompts } from "@/lib/actions/generate";
import type { StoredResult } from "@/lib/cloudinary/generation";
import { lockOpenChat } from "@/lib/data/history";
import type { Caller, Member } from "@/lib/data/types";
import { LimitReached, charge, refund } from "@/lib/data/usage";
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

/**
 * Creates the user's row on their first write, and refuses one whose account is being or was deleted.
 * It holds the row until the transaction ends, so a delete can't start halfway through a send.
 */
export async function requireLiveUser(tx: Tx, userId: string) {
  await tx.orm.public.User.upsert({ create: { id: userId }, update: {} });
  await tx.execute(tx.raw.sql`SELECT id FROM "User" WHERE id = ${userId}::text FOR SHARE`.affectedCount().build());
  const user = await tx.orm.public.User.where({ id: userId }).select("deletedAt").first();
  if (!user || user.deletedAt) throw new AccountDeleted();
}

/**
 * One finished ad or version the caller's workspace owns. A 16:9 fill is stored as a result too, but
 * it is one shape of its ad, so it can't be selected, edited, extended or given a headline.
 */
export async function findAd(tx: Pick<Tx, "orm">, { workspaceId }: Caller, assetId: string) {
  const ad = await tx.orm.public.Asset.where({ id: assetId, workspaceId, kind: "result" })
    .select("id", "chatId", "publicId")
    .include("generation", (job) => job.select("action", "direction"))
    .first();
  if (!ad?.generation || ad.generation.action === "fill" || ad.generation.action === "upscale") return null;
  return { id: ad.id, chatId: ad.chatId, publicId: ad.publicId, direction: ad.generation.direction };
}

/** A job and its charge need the month's row to exist. used stays as it is. */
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
  member: Member,
  message: { id: string; chatId: string; userId: string; workspaceId: string; text: string; idempotencyKey: string },
  photoId: string,
  concepts: number,
): Promise<string[]> {
  const usageMonth = await openMonth(tx, message.workspaceId);
  const prompts = adPrompts(message.text, concepts);
  await charge(tx, member, usageMonth, prompts.length * AD_COST);
  const ids: string[] = [];
  for (const [index, prompt] of prompts.entries()) {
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
  member: Member,
  message: { id: string; chatId: string; userId: string; workspaceId: string; idempotencyKey: string },
  edit: { action: EditAction; sourceAssetId: string; prompt: string; direction: string | null },
): Promise<string> {
  const usageMonth = await openMonth(tx, message.workspaceId);
  await charge(tx, member, usageMonth, EDIT_COST);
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

export type FillResult = { ok: true; jobId: string | null } | { ok: false; error: "ad_not_found" | "account_deleted" | "limit_reached" };

/**
 * Queues the one 16:9 fill an ad can have. jobId is null when there already is one, waiting, running
 * or done, so pressing twice, or two teammates pressing, starts one. After a failure the new job
 * replaces the failed one, and first uses any image that one left.
 */
export async function queueFill(caller: Member, assetId: string): Promise<FillResult> {
  const { userId, workspaceId } = caller;
  try {
    return await db.transaction(async (tx): Promise<FillResult> => {
      const ad = await findAd(tx, caller, assetId);
      if (!ad) return { ok: false, error: "ad_not_found" };
      await requireLiveUser(tx, userId);
      if (!(await lockOpenChat(tx, caller, ad.chatId))) return { ok: false, error: "ad_not_found" };
      const [newest] = currentAttempts(
        await tx.orm.public.Generation.where({ sourceAssetId: ad.id, workspaceId, action: "fill" })
          .select("id", "idempotencyKey", "status")
          .all(),
      );
      if (newest && newest.status !== "failed") return { ok: true, jobId: null };
      const usageMonth = await openMonth(tx, workspaceId);
      const job = await tx.orm.public.Generation.create({
        chatId: ad.chatId,
        userId,
        workspaceId,
        action: "fill",
        sourceAssetId: ad.id,
        status: "queued",
        cost: FILL_COST,
        usageMonth,
        idempotencyKey: newest ? retryKey(newest.id) : `${ad.id}:fill`,
        prompt: FILL_STEP,
      });
      // After the insert, so a second press hits the one-fill index before it reads the limit.
      await charge(tx, caller, usageMonth, FILL_COST);
      return { ok: true, jobId: job.id };
    });
  } catch (error) {
    if (error instanceof AccountDeleted) return { ok: false, error: "account_deleted" };
    if (error instanceof LimitReached) return { ok: false, error: "limit_reached" };
    if (isUniqueViolation(error)) return { ok: true, jobId: null };
    throw error;
  }
}

/** The jobs a message asked for. A fill or an upscale has no message to show a retry in. */
const RETRYABLE = ["generate", "edit", "background", "remove"] as const;

export type RetryResult = { ok: true; jobId: string | null } | { ok: false; error: "not_found" | "account_deleted" | "limit_reached" };

/**
 * Queues one new job in place of a failed one, which stays as it is. jobId is null when the
 * retry already exists, so pressing twice, or two teammates pressing, starts one. Not yours, unknown and not failed look the same.
 */
export async function queueRetry(caller: Member, failedId: string): Promise<RetryResult> {
  const { userId, workspaceId } = caller;
  try {
    return await db.transaction(async (tx): Promise<RetryResult> => {
      const failed = await tx.orm.public.Generation.where({ id: failedId, workspaceId, status: "failed" })
        .where((job) => job.action.in([...RETRYABLE]))
        .include("message", (message) => message.select("text"))
        .first();
      if (!failed) return { ok: false, error: "not_found" };
      await requireLiveUser(tx, userId);
      if (!(await lockOpenChat(tx, caller, failed.chatId))) return { ok: false, error: "not_found" };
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
        prompt: failed.prompt ?? adPrompts(failed.message?.text ?? "A clean studio ad.", 1)[0],
        direction: failed.direction,
      });
      // After the insert, so a second press hits the unique key before it reads the limit.
      await charge(tx, caller, usageMonth, failed.cost);
      await tx.orm.public.Chat.where({ id: failed.chatId, workspaceId }).updateAll({ updatedAt: new Date() });
      return { ok: true, jobId: job.id };
    });
  } catch (error) {
    if (error instanceof AccountDeleted) return { ok: false, error: "account_deleted" };
    if (error instanceof LimitReached) return { ok: false, error: "limit_reached" };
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
 * running → succeeded, with its image row. A new version keeps its source's headline. It is selected
 * only if the chat still shows the image it was made from, or nothing. A pick the user made meanwhile
 * stays. A 16:9 fill is a shape of its ad, so it has no headline of its own and is never selected.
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
      .select("chatId", "sourceAssetId", "userId", "action")
      .include("sourceAsset", (source) => source.select("headline"))
      .firstOrThrow();
    const isFill = job.action === "fill";
    const asset = await tx.orm.public.Asset.create({
      chatId: job.chatId,
      workspaceId,
      userId: job.userId,
      kind: "result",
      parentId: job.sourceAssetId,
      generationId: jobId,
      headline: isFill ? null : (job.sourceAsset?.headline ?? null),
      ...result,
    });
    if (isFill) return true;
    await tx.orm.public.Chat.where({ id: job.chatId, workspaceId })
      .where((chat) => or(chat.selectedAssetId.isNull(), chat.selectedAssetId.eq(job.sourceAssetId)))
      .updateAll({ selectedAssetId: asset.id });
    return true;
  });
}

/** queued or running → failed, with the reason the user sees. Only the call that changes it gives the cost back. */
export async function fail(caller: Caller, jobId: string, reason: string): Promise<boolean> {
  const { workspaceId } = caller;
  return db.transaction(async (tx) => {
    const changed = await tx.orm.public.Generation.where({ id: jobId, workspaceId })
      .where((job) => job.status.in(["queued", "running"]))
      .updateAndCount({ status: "failed", error: reason, finishedAt: new Date() });
    if (changed === 0) return false;
    const job = await tx.orm.public.Generation.where({ id: jobId, workspaceId }).select("cost", "usageMonth").firstOrThrow();
    await refund(tx, caller, job.usageMonth, job.cost);
    return true;
  });
}
