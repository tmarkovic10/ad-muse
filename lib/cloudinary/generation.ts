// Cloudinary Image Generation (prompts/06-first-real-ads.md): start, check, find, make private.
// The SDK has no call for it, so this talks to the HTTP API. Server only. Pass only ids read
// from rows the caller owns.

import { z } from "zod";
import { cloudinaryClient } from "./config";
import { withTimeout } from "@/lib/timeout";

const START_TIMEOUT_MS = 30_000;
const CALL_TIMEOUT_MS = 10_000;

/** Every result lives at its job's id, so any later process can find it (invariant 8). */
export function resultPublicId(generationId: string) {
  return `generations/${generationId}`;
}

export type ImageRequest = {
  prompt: string;
  model: string;
  width: number;
  height: number;
};

/** missing: the thing to remove isn't in the picture. */
export type RefusalReason = "content" | "quota" | "photo" | "busy" | "missing" | "other";

export type StartResult =
  | { state: "started"; taskId: string }
  /** Cloudinary said no, so nothing was made or billed. */
  | { state: "refused"; reason: RefusalReason }
  /** It may have started. Look for the image, and never send the start again. */
  | { state: "unknown" };

export type TaskState =
  | { state: "running" | "completed" }
  | { state: "failed"; reason: RefusalReason }
  /** Cloudinary doesn't know the task. */
  | { state: "gone" }
  /** The check itself failed, so ask again. */
  | { state: "unknown" };

/** A finished private image, as Cloudinary reports it. */
export type StoredResult = {
  publicId: string;
  cloudinaryAssetId: string;
  width: number;
  height: number;
  bytes: number;
  format: string;
};

const TaskAnswer = z.object({
  data: z.object({
    task_id: z.string().regex(/^[a-f0-9]{1,256}$/),
    status: z.enum(["pending", "processing", "completed", "failed"]),
  }),
});

const Refusal = z.object({
  error: z.object({ category: z.string().optional(), code: z.string().optional(), message: z.string().optional() }),
});

async function call(path: string, init: { method: "GET" | "POST"; body?: string }, ms: number) {
  const { cloudName, apiKey, apiSecret } = cloudinaryClient();
  const response = await fetch(`https://api.cloudinary.com/v2/generate/${cloudName}/${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(ms),
  });
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}

/** Logs only the reason, never the request, which carries the credentials. */
function logFailure(what: string, error: unknown) {
  const known = Refusal.safeParse(error);
  const reason = known.success
    ? `${known.data.error.code ?? ""} ${known.data.error.message ?? ""}`.trim()
    : error instanceof Error
      ? error.message
      : "unknown answer";
  console.error(`Cloudinary: ${what}: ${reason}`);
}

function refusalReason(status: number, body: unknown): RefusalReason {
  const code = Refusal.safeParse(body).data?.error.code;
  if (status === 402) return "quota";
  if (status === 429 || status === 420) return "busy";
  if (code === "MG_00700") return "content";
  // 00704 not found (documented), 00706 could not be resolved (what this account answers).
  if (code === "MG_00704" || code === "MG_00706") return "photo";
  return "other";
}

/** Starts one paid image made from stored images, which the prompt calls [1], [2]. Call it once per job: a repeat bills again. */
export async function startGeneration(
  generationId: string,
  imageAssetIds: string[],
  request: ImageRequest,
): Promise<StartResult> {
  let answer: Awaited<ReturnType<typeof call>>;
  try {
    answer = await call(
      "image_to_image",
      {
        method: "POST",
        body: JSON.stringify({
          prompt: request.prompt,
          reference_images: imageAssetIds.map((asset_id) => ({ source_type: "managed_asset", asset_id })),
          model: { id: request.model },
          image_size: { width: request.width, height: request.height },
          format: "png",
          target: { target_type: "managed_asset", public_id: resultPublicId(generationId) },
          async: true,
        }),
      },
      START_TIMEOUT_MS,
    );
  } catch (error) {
    logFailure("a start got no answer", error);
    return { state: "unknown" };
  }

  if (answer.status >= 400 && answer.status < 500) {
    logFailure("refused a start", answer.body);
    return { state: "refused", reason: refusalReason(answer.status, answer.body) };
  }
  const task = TaskAnswer.safeParse(answer.body);
  if (!task.success) {
    logFailure(`a start answered ${answer.status}`, answer.body);
    return { state: "unknown" };
  }
  return { state: "started", taskId: task.data.data.task_id };
}

/** Where a started task is. */
export async function checkTask(taskId: string): Promise<TaskState> {
  let answer: Awaited<ReturnType<typeof call>>;
  try {
    answer = await call(`tasks/${encodeURIComponent(taskId)}`, { method: "GET" }, CALL_TIMEOUT_MS);
  } catch (error) {
    logFailure("a task check got no answer", error);
    return { state: "unknown" };
  }
  const { status, body } = answer;
  const task = TaskAnswer.safeParse(body);
  if (!task.success) {
    logFailure(`a task check answered ${status}`, body);
    const code = Refusal.safeParse(body).data?.error.code;
    // 00002 invalid id, 00015 not found.
    return { state: code === "MG_00002" || code === "MG_00015" ? "gone" : "unknown" };
  }
  const state = task.data.data.status;
  if (state === "completed") return { state };
  if (state === "failed") {
    // The docs don't say where a failed task puts its reason, so look in both places and log its shape.
    const inner = (body as { data?: unknown }).data;
    const reason = Refusal.safeParse(body).success ? body : inner;
    logFailure(`a task failed (fields: ${Object.keys((inner ?? {}) as object).join(", ")})`, reason);
    return { state: "failed", reason: refusalReason(status, reason) };
  }
  return { state: "running" };
}

const AdminError = z.object({ error: z.object({ http_code: z.number(), message: z.string() }) });

const Stored = z.object({
  public_id: z.string(),
  type: z.enum(["upload", "authenticated"]),
  resource_type: z.literal("image"),
  asset_id: z.string().min(1),
  format: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bytes: z.number().int().positive(),
});

/** The image stored at an address, or null when nothing is there. Throws when Cloudinary can't say. */
async function lookUp(publicId: string, type: "upload" | "authenticated"): Promise<StoredResult | null> {
  const { cloudinary } = cloudinaryClient();
  let answer: unknown;
  try {
    answer = await withTimeout(cloudinary.api.resource(publicId, { type, resource_type: "image" }), CALL_TIMEOUT_MS);
  } catch (error) {
    const known = AdminError.safeParse(error);
    if (known.success && known.data.error.http_code === 404) return null;
    throw new Error(known.success ? known.data.error.message : error instanceof Error ? error.message : "unknown error");
  }
  return toResult(answer, publicId, type);
}

export function toResult(answer: unknown, publicId: string, type: "upload" | "authenticated"): StoredResult {
  const stored = Stored.parse(answer);
  if (stored.public_id !== publicId || stored.type !== type) throw new Error("Cloudinary answered about another image.");
  const { asset_id, width, height, bytes, format } = stored;
  return { publicId, cloudinaryAssetId: asset_id, width, height, bytes, format };
}

/**
 * Finds the image job `from` made and leaves it private at job `to`'s address (the same job,
 * unless a retry takes over an earlier attempt's image). Generated images always arrive as
 * public "upload", so this is what makes them private. Safe to repeat.
 * Null means there is no image. Throws when Cloudinary can't say.
 */
export async function claimResult(from: string, to: string = from): Promise<StoredResult | null> {
  const target = resultPublicId(to);
  const done = await lookUp(target, "authenticated");
  if (done) return done;

  const source = resultPublicId(from);
  let type: "upload" | "authenticated" = "upload";
  let found = await lookUp(source, type);
  if (!found && from !== to) {
    type = "authenticated";
    found = await lookUp(source, type);
  }
  if (!found) return null;

  const { cloudinary } = cloudinaryClient();
  try {
    const renamed: unknown = await withTimeout(
      cloudinary.uploader.rename(source, target, {
        type,
        to_type: "authenticated",
        resource_type: "image",
        overwrite: false,
        invalidate: true,
      }),
      CALL_TIMEOUT_MS,
    );
    return toResult(renamed, target, "authenticated");
  } catch (error) {
    // The rename may have worked, here or in another process, even if its answer didn't arrive.
    const moved = await lookUp(target, "authenticated");
    if (moved) return moved;
    const known = Refusal.safeParse(error);
    throw new Error(known.success ? known.data.error.message : error instanceof Error ? error.message : "rename failed");
  }
}

/** The account's Image Generation credits used and allowed this month. For the check scripts. */
export async function generationCredits(): Promise<{ used: number; limit: number }> {
  const { cloudinary } = cloudinaryClient();
  const usage: unknown = await withTimeout(cloudinary.api.usage(), CALL_TIMEOUT_MS);
  const { image_generation } = z
    .object({ image_generation: z.object({ usage: z.number(), limit: z.number() }) })
    .parse(usage);
  return { used: image_generation.usage, limit: image_generation.limit };
}
