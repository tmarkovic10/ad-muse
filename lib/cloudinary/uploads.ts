// Product photo uploads (prompts/05-uploads.md). The server picks the address and signs it,
// the browser sends the file straight to Cloudinary, and the server checks what arrived.
// Every function takes the session's userId and builds the path from it, so another
// user's file can't be named.

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { cloudinaryClient } from "./config";
import { withTimeout } from "./timeout";

const MAX_BYTES = 10 * 1024 * 1024;
const FORMATS = ["jpg", "png", "webp"] as const;
const CONFIRM_TIMEOUT_MS = 10_000;

const UploadId = z.uuid();

/** What the browser needs to send one file to the one address the server chose. */
export type SignedUpload = { uploadId: string; url: string; fields: Record<string, string> };

/** A photo as Cloudinary reports it, never as the browser claims. */
export type ConfirmedPhoto = {
  publicId: string;
  cloudinaryAssetId: string;
  width: number;
  height: number;
  bytes: number;
  format: (typeof FORMATS)[number];
};

export type ConfirmResult =
  | { ok: true; photo: ConfirmedPhoto }
  | { ok: false; error: "photo_not_found" | "photo_unsupported" | "photo_unavailable" };

export function uploadFolder(userId: string) {
  return `users/${userId}/uploads`;
}

export function uploadPublicId(userId: string, uploadId: string) {
  return `${uploadFolder(userId)}/${uploadId}`;
}

/**
 * Signs an upload to a new private address in the user's folder. Cloudinary refuses the
 * file if any signed field changes. The signature lasts an hour, and overwrite=false
 * means using it again can't replace the photo.
 */
export function signUpload(userId: string): SignedUpload {
  const { cloudinary, cloudName, apiKey, apiSecret } = cloudinaryClient();
  const uploadId = randomUUID();
  const signed = {
    allowed_formats: FORMATS.join(","),
    asset_folder: uploadFolder(userId),
    overwrite: "false",
    public_id: uploadPublicId(userId, uploadId),
    timestamp: String(Math.floor(Date.now() / 1000)),
    type: "authenticated",
  };
  const signature = cloudinary.utils.api_sign_request(signed, apiSecret);
  return {
    uploadId,
    url: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    fields: { ...signed, api_key: apiKey, signature },
  };
}

const AdminError = z.object({ error: z.object({ http_code: z.number(), message: z.string() }) });

/** Asks Cloudinary what is really stored at this user's upload. Missing and not yours look the same. */
export async function confirmUpload(userId: string, uploadId: string): Promise<ConfirmResult> {
  if (!UploadId.safeParse(uploadId).success) return { ok: false, error: "photo_not_found" };
  const publicId = uploadPublicId(userId, uploadId);
  const { cloudinary } = cloudinaryClient();

  let answer: unknown;
  try {
    answer = await withTimeout(
      cloudinary.api.resource(publicId, { type: "authenticated", resource_type: "image" }),
      CONFIRM_TIMEOUT_MS,
    );
  } catch (error) {
    // The SDK's error also carries the request with its credentials, so log only the reason.
    const known = AdminError.safeParse(error);
    if (known.success && known.data.error.http_code === 404) return { ok: false, error: "photo_not_found" };
    console.error(
      "Cloudinary couldn't confirm an upload:",
      known.success ? `${known.data.error.http_code} ${known.data.error.message}` : error instanceof Error ? error.message : "unknown error",
    );
    return { ok: false, error: "photo_unavailable" };
  }

  const Stored = z.object({
    public_id: z.literal(publicId),
    type: z.literal("authenticated"),
    resource_type: z.literal("image"),
    asset_id: z.string().min(1),
    format: z.enum(FORMATS),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    bytes: z.number().int().positive().max(MAX_BYTES),
  });
  const stored = Stored.safeParse(answer);
  if (!stored.success) return { ok: false, error: "photo_unsupported" };

  const { asset_id, format, width, height, bytes } = stored.data;
  return { ok: true, photo: { publicId, cloudinaryAssetId: asset_id, format, width, height, bytes } };
}
