// Runs one ad job after its row is saved (docs/data-model.md §4). Called from after(), so the
// server can stop at any point. recover() then settles the job from what is in Cloudinary.

import { setTimeout as sleep } from "node:timers/promises";
import { imageRequest } from "@/lib/actions/generate";
import {
  checkTask,
  claimResult,
  startGeneration,
  type RefusalReason,
  type StoredResult,
} from "@/lib/cloudinary/generation";
import { effectUrl, requestEffect, storeEffect } from "@/lib/cloudinary/effects";
import type { Caller } from "@/lib/data/types";
import { db } from "@/prisma/db";
import { claim, complete, fail, retriedId, saveTask } from "./transitions";

/** Give up this long after the job started. */
const DEADLINE_MS = 90_000;
const CHECK_EVERY_MS = 2_000;
const ASK_EFFECT_EVERY_MS = 3_000;
const EFFECT_TIMEOUT_MS = 30_000;
/** Looking by address uses the Admin API, which has an hourly limit, so do it less often. */
const LOOK_EVERY_MS = 5_000;
/** Looks for the image of a finished task before calling it missing. */
const LOOKS_WHEN_DONE = 3;
/** A job live for longer than this has lost its server. */
const STALE_MS = 120_000;

/** Shown to the user, so plain words. The details are in the server log. */
const REASONS: Record<RefusalReason | "source" | "timeout" | "unreachable" | "stopped", string> = {
  content: "The content check refused this prompt. Reword it and send it again.",
  quota: "AdMuse is out of image credits for now. Try again later.",
  photo: "The product photo couldn't be read. Start a new chat with the photo.",
  source: "This version couldn't be read. Pick another version and try again.",
  missing: "Couldn't find that in the ad. Describe it another way.",
  busy: "Too many ads are being made right now. Try again in a minute.",
  other: "The image model couldn't make this one. Try again.",
  timeout: "This one took too long. Try again.",
  unreachable: "Couldn't reach the image service. Try again.",
  stopped: "This one was interrupted. Try again.",
};

type Outcome = { image: StoredResult } | { failed: keyof typeof REASONS };

type Attempt = { id: string; providerTaskId: string | null };

async function loadJob(caller: Caller, jobId: string) {
  return db.orm.public.Generation.where({ id: jobId, workspaceId: caller.workspaceId })
    .select("id", "chatId", "action", "idempotencyKey", "prompt")
    .include("sourceAsset", (asset) => asset.select("publicId", "cloudinaryAssetId"))
    .firstOrThrow();
}

/** The chat's product photo: its first upload. */
async function productPhoto(caller: Caller, chatId: string) {
  return db.orm.public.Asset.where({ chatId, workspaceId: caller.workspaceId, kind: "upload" })
    .select("cloudinaryAssetId")
    .orderBy([(a) => a.createdAt.asc(), (a) => a.id.asc()])
    .firstOrThrow();
}

/** The failed attempts a retry replaces, newest first. Empty for a first attempt. */
async function earlierAttempts(caller: Caller, idempotencyKey: string): Promise<Attempt[]> {
  const attempts: Attempt[] = [];
  let id = retriedId(idempotencyKey);
  while (id) {
    const job = await db.orm.public.Generation.where({ id, workspaceId: caller.workspaceId }).select("id", "idempotencyKey", "providerTaskId").first();
    if (!job) break;
    attempts.push(job);
    id = retriedId(job.idempotencyKey);
  }
  return attempts;
}

/** Looks for the image at the job's own address, then at its earlier attempts'. */
async function findImage(jobId: string, earlier: Attempt[]): Promise<StoredResult | null> {
  for (const attempt of [{ id: jobId }, ...earlier]) {
    const image = await claimResult(attempt.id, jobId);
    if (image) return image;
  }
  return null;
}

function logUnreachable(error: unknown) {
  console.error("Cloudinary: couldn't look for an image:", error instanceof Error ? error.message : "unknown error");
}

/** Waits for the image `from` is making, until the deadline, and leaves it at `to`'s address. */
async function waitForImage(from: string, to: string, taskId: string | null, deadline: number): Promise<Outcome> {
  let task = taskId;
  let looksLeft = Infinity;
  while (Date.now() < deadline) {
    await sleep(task ? CHECK_EVERY_MS : LOOK_EVERY_MS);
    if (task) {
      const check = await checkTask(task);
      if (check.state === "failed") return { failed: check.reason };
      if (check.state === "gone") task = null;
      if (check.state !== "completed") continue;
      task = null;
      looksLeft = LOOKS_WHEN_DONE;
    }
    try {
      const image = await claimResult(from, to);
      if (image) return { image };
      // For example, Cloudinary only kept a temporary copy.
      if (--looksLeft === 0) return { failed: "other" };
    } catch (error) {
      logUnreachable(error);
    }
  }
  return { failed: "timeout" };
}

/**
 * Makes a Background, a Remove or a 16:9 fill and keeps the result at the job's address. The same URL always
 * gives the same stored image, so asking again, here or in a retry, doesn't make a new one.
 */
async function makeEffect(jobId: string, sourcePublicId: string, step: string, deadline: number): Promise<Outcome> {
  const url = effectUrl(sourcePublicId, step);
  let made = false;
  while (Date.now() < deadline) {
    if (!made) {
      const answer = await requestEffect(url, Math.min(EFFECT_TIMEOUT_MS, deadline - Date.now()));
      if (answer.state === "refused") return { failed: answer.reason === "photo" ? "source" : answer.reason };
      made = answer.state === "ready";
    }
    if (made) {
      try {
        return { image: await storeEffect(url, jobId) };
      } catch (error) {
        console.error("Cloudinary: couldn't store an effect:", error instanceof Error ? error.message : "unknown error");
      }
    }
    await sleep(ASK_EFFECT_EVERY_MS);
  }
  return { failed: "timeout" };
}

async function makeAd(caller: Caller, jobId: string): Promise<Outcome> {
  const deadline = Date.now() + DEADLINE_MS;
  const job = await loadJob(caller, jobId);

  // An earlier attempt may have finished after we gave up. It is already paid for, so use it.
  const earlier = await earlierAttempts(caller, job.idempotencyKey);
  if (earlier.length > 0) {
    try {
      const image = await findImage(jobId, earlier);
      if (image) return { image };
    } catch (error) {
      logUnreachable(error);
      return { failed: "unreachable" };
    }
    for (const attempt of earlier) {
      if (!attempt.providerTaskId) continue;
      const { state } = await checkTask(attempt.providerTaskId);
      if (state === "unknown") return { failed: "unreachable" };
      if (state === "running" || state === "completed") {
        return waitForImage(attempt.id, jobId, attempt.providerTaskId, deadline);
      }
    }
  }

  if (!job.prompt || !job.sourceAsset) return { failed: "other" };
  const { action, sourceAsset } = job;
  if (action === "background" || action === "remove") {
    return makeEffect(jobId, sourceAsset.publicId, `e_${job.prompt}`, deadline);
  }
  if (action === "fill") return makeEffect(jobId, sourceAsset.publicId, job.prompt, deadline);

  // An edit starts from the ad, with the product photo beside it as the reference for the product.
  const images = [sourceAsset.cloudinaryAssetId];
  if (action === "edit") images.push((await productPhoto(caller, job.chatId)).cloudinaryAssetId);
  const started = await startGeneration(jobId, images, imageRequest(job.prompt));
  if (started.state === "refused") {
    return { failed: started.reason === "photo" && action === "edit" ? "source" : started.reason };
  }
  if (started.state === "unknown") return waitForImage(jobId, jobId, null, deadline);
  await saveTask(caller, jobId, started.taskId);
  return waitForImage(jobId, jobId, started.taskId, deadline);
}

/** Takes one queued job to succeeded or failed. Never throws, because nothing is listening. */
export async function runJob(caller: Caller, jobId: string): Promise<void> {
  try {
    if (!(await claim(caller, jobId))) return;
    const outcome = await makeAd(caller, jobId);
    if ("image" in outcome) await complete(caller, jobId, outcome.image);
    else await fail(caller, jobId, REASONS[outcome.failed]);
  } catch (error) {
    // The job stays live, and recover() settles it from what is in Cloudinary.
    console.error("An ad job stopped:", error instanceof Error ? error.message : "unknown error");
  }
}

export async function runJobs(caller: Caller, jobIds: string[]): Promise<void> {
  await Promise.all(jobIds.map((id) => runJob(caller, id)));
}

type LiveJob = { id: string; status: string; createdAt: Date; startedAt: Date | null };

/** True when a job has been live for so long that the server running it must have stopped. */
export function isStale(job: LiveJob, now = new Date()): boolean {
  if (job.status !== "queued" && job.status !== "running") return false;
  return now.getTime() - (job.startedAt ?? job.createdAt).getTime() > STALE_MS;
}

const recovering = new Set<string>();

/** Settles a job whose server stopped: uses its image if there is one, otherwise fails it. */
export async function recover(caller: Caller, jobId: string): Promise<void> {
  if (recovering.has(jobId)) return;
  recovering.add(jobId);
  try {
    const job = await db.orm.public.Generation.where({ id: jobId, workspaceId: caller.workspaceId })
      .select("id", "status", "createdAt", "startedAt", "idempotencyKey")
      .first();
    if (!job || !isStale(job)) return;
    const image =
      job.status === "running" ? await findImage(jobId, await earlierAttempts(caller, job.idempotencyKey)) : null;
    if (image) await complete(caller, jobId, image);
    else await fail(caller, jobId, REASONS.stopped);
  } catch (error) {
    // Cloudinary couldn't say, so leave it. The next look tries again.
    logUnreachable(error);
  } finally {
    recovering.delete(jobId);
  }
}
