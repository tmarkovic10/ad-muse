// Deleting (prompts/12-profile.md): mark, then purge, then forget. Files go before rows, because the rows
// are the only list of which files there are. Every step can be repeated, so a failed delete is tried again.

import { z } from "zod";
import { resultPublicId } from "@/lib/cloudinary/generation";
import { deleteImages } from "@/lib/cloudinary/delete";
import { isStale, recover } from "@/lib/jobs/run";
import { db } from "@/prisma/db";
import { historyStart } from "./history";
import { mayDelete } from "./studio";
import type { Member } from "./types";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type JobFilter = { chatId: string } | { workspaceId: string } | { userId: string };

/** An ad is still being made. Throwing it rolls the mark back. */
export class StillMaking extends Error {}

/** Settles jobs whose server stopped long ago, so they can't block a delete forever. */
export async function settleStaleJobs(filter: JobFilter): Promise<void> {
  const jobs = await liveJobs(db, filter);
  await Promise.all(jobs.filter((job) => isStale(job)).map((job) => recover(job, job.id)));
}

function liveJobs(tx: Pick<Tx, "orm">, filter: JobFilter) {
  return tx.orm.public.Generation.where(filter)
    .where((job) => job.status.in(["queued", "running"]))
    .select("id", "userId", "workspaceId", "status", "createdAt", "startedAt")
    .all();
}

export async function refuseWhileMaking(tx: Pick<Tx, "orm">, filter: JobFilter): Promise<void> {
  if ((await liveJobs(tx, filter)).length > 0) throw new StillMaking();
}

/** Deletes the images of some chats: their photos, and the address of every job, because a failed one may have left an image. */
export async function deleteChatImages(filter: { chatId: string } | { workspaceId: string }): Promise<void> {
  const photos = await db.orm.public.Asset.where(filter).select("publicId").all();
  const jobs = await db.orm.public.Generation.where(filter).select("id").all();
  await deleteImages([...new Set([...photos.map((photo) => photo.publicId), ...jobs.map((job) => resultPublicId(job.id))])]);
}

/** Moves the cost of a chat's jobs to deletedCost before they go. Nothing is given back. */
async function keepCosts(tx: Tx, workspaceId: string, chatId: string) {
  await tx.execute(
    tx.raw.sql`UPDATE "UsageMonth" AS u SET "deletedCost" = u."deletedCost" + j.cost
      FROM (SELECT "usageMonth", SUM(cost)::int AS cost FROM "Generation"
            WHERE "chatId" = ${chatId}::uuid AND "workspaceId" = ${workspaceId}::text AND status <> 'failed' GROUP BY "usageMonth") AS j
      WHERE u."workspaceId" = ${workspaceId}::text AND u.month = j."usageMonth"`
      .affectedCount()
      .build(),
  );
}

export type DeleteChatResult = { ok: true } | { ok: false; error: "not_found" | "still_making" };

/**
 * Deletes one chat with its photo, ads and messages. Unknown, in another workspace and not theirs to
 * delete look the same. Throws when a file couldn't be deleted. The chat then stays marked, and calling this again finishes.
 */
export async function deleteChat(caller: Member & { isAdmin: boolean }, chatId: string): Promise<DeleteChatResult> {
  const { workspaceId } = caller;
  if (!z.uuid().safeParse(chatId).success) return { ok: false, error: "not_found" };
  const chat = await db.orm.public.Chat.where({ id: chatId, workspaceId }).select("userId", "updatedAt").first();
  const start = historyStart(caller);
  if (!chat || !mayDelete(caller, chat.userId) || (start && chat.updatedAt < start)) return { ok: false, error: "not_found" };

  await settleStaleJobs({ chatId });
  try {
    await db.transaction(async (tx) => {
      // The update waits for any send in this chat, so the look for its jobs below sees them.
      await tx.orm.public.Chat.where({ id: chatId, workspaceId }).updateAll({ deletedAt: new Date() });
      await refuseWhileMaking(tx, { chatId });
    });
  } catch (error) {
    if (error instanceof StillMaking) return { ok: false, error: "still_making" };
    throw error;
  }

  await deleteChatImages({ chatId });

  await db.transaction(async (tx) => {
    const { affectedRows } = await tx.execute(
      tx.raw.sql`SELECT id FROM "Chat" WHERE id = ${chatId}::uuid AND "workspaceId" = ${workspaceId}::text FOR UPDATE`.affectedCount().build(),
    );
    // Another press finished it.
    if (affectedRows === 0) return;
    await keepCosts(tx, workspaceId, chatId);
    await tx.orm.public.Chat.where({ id: chatId, workspaceId }).deleteAll();
  });
  return { ok: true };
}
