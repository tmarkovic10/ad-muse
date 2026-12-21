// Cloudinary's AI effects on a stored image: Background and Remove (prompts/07-edit-ads.md), and the
// 16:9 fill (prompts/09-headline-resize-download.md).
// An effect is a signed URL. Cloudinary makes the result on the first request, keeps it, and serves
// the same one again, so asking twice is safe. The browser never gets one of these URLs.
// Server only. Pass only images read from rows the caller owns.

import { cloudinaryClient } from "./config";
import { claimResult, resultPublicId, toResult, type RefusalReason, type StoredResult } from "./generation";
import { withTimeout } from "@/lib/timeout";

const STORE_TIMEOUT_MS = 30_000;

export type EffectState =
  | { state: "ready" }
  /** Still being made, or no clear answer. Ask for the same URL again. */
  | { state: "pending" }
  | { state: "refused"; reason: RefusalReason };

/**
 * The signed URL of one effect on one private image, for example "e_gen_remove:prompt_the cup".
 * lib/actions/edit.ts has already cleaned the user's words. Cloudinary checks the signature against the plain words, so the SDK signs them
 * plain, as a raw transformation (its effect option turns spaces into underscores), and only
 * then are they encoded. Encoding first answers 401.
 */
export function effectUrl(publicId: string, step: string): string {
  const { cloudinary } = cloudinaryClient();
  const signed = cloudinary.url(publicId, {
    type: "authenticated",
    resource_type: "image",
    secure: true,
    sign_url: true,
    analytics: false,
    raw_transformation: `${step}/f_png`,
  });
  return new URL(signed).href;
}

/** Asks Cloudinary to make the effect, or finds out how far it is. */
export async function requestEffect(url: string, ms = 30_000): Promise<EffectState> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(ms) });
    // Only the answer matters here. Cloudinary copies the image itself in storeEffect.
    await response.body?.cancel();
  } catch (error) {
    console.error("Cloudinary: an effect got no answer:", error instanceof Error ? error.message : "unknown error");
    return { state: "pending" };
  }
  if (response.ok) return { state: "ready" };
  if (response.status === 423) return { state: "pending" };

  console.error(`Cloudinary: an effect answered ${response.status}: ${response.headers.get("x-cld-error") ?? "no reason"}`);
  if (response.status >= 500) return { state: "pending" };
  if (response.status === 404) return { state: "refused", reason: "photo" };
  if (/could not find/i.test(response.headers.get("x-cld-error") ?? "")) return { state: "refused", reason: "missing" };
  if (response.status === 420 || response.status === 429) return { state: "refused", reason: "busy" };
  return { state: "refused", reason: "other" };
}

/**
 * Saves a finished effect as the job's own private image. Safe to repeat: it never overwrites.
 * Throws when Cloudinary can't say whether it worked.
 */
export async function storeEffect(url: string, generationId: string): Promise<StoredResult> {
  const { cloudinary } = cloudinaryClient();
  const publicId = resultPublicId(generationId);
  try {
    const stored: unknown = await withTimeout(
      cloudinary.uploader.upload(url, {
        public_id: publicId,
        type: "authenticated",
        resource_type: "image",
        overwrite: false,
      }),
      STORE_TIMEOUT_MS,
    );
    return toResult(stored, publicId, "authenticated");
  } catch (error) {
    // The upload may have worked even if its answer didn't arrive.
    const done = await claimResult(generationId);
    if (done) return done;
    const reason = (error as { message?: unknown } | null)?.message;
    throw new Error(typeof reason === "string" ? reason : "the upload failed");
  }
}
