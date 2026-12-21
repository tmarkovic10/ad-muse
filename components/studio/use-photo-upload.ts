"use client";

import { useEffect, useRef, useState } from "react";
import type { CreateUploadAction } from "./form-state";

const UPLOAD_TIMEOUT_MS = 60_000;

const FAILED = "That photo didn't upload. Try again.";
const WRONG_FILE = "That file isn't a JPG, PNG or WebP. Pick another one.";
const TOO_MANY_PIXELS = "That photo has too many pixels. Pick one under 25 megapixels.";

type PhotoUpload =
  | { status: "empty"; draft: null; error?: undefined }
  | { status: "uploading"; draft: null; error?: undefined }
  | { status: "failed"; draft: null; error: string }
  /** idempotencyKey belongs to this photo, so pressing Generate twice saves one chat. */
  | { status: "done"; draft: { uploadId: string; idempotencyKey: string }; error?: undefined };

async function refusal(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  const reason = body?.error?.message ?? "";
  if (/megapixel|pixels/i.test(reason)) return TOO_MANY_PIXELS;
  if (/file format|invalid image/i.test(reason)) return WRONG_FILE;
  return FAILED;
}

/** Uploads a photo from the browser straight to Cloudinary, at an address the server picked and signed. */
export function usePhotoUpload(createUpload: CreateUploadAction, workspaceId: string) {
  const [upload, setUpload] = useState<PhotoUpload>({ status: "empty", draft: null });
  const file = useRef<File | null>(null);
  const running = useRef<AbortController | null>(null);

  // Leaving the page stops the upload.
  useEffect(() => () => running.current?.abort(), []);

  async function pick(picked: File | null) {
    running.current?.abort();
    file.current = picked;
    if (!picked) {
      setUpload({ status: "empty", draft: null });
      return;
    }

    const controller = new AbortController();
    running.current = controller;
    setUpload({ status: "uploading", draft: null });
    let next: PhotoUpload;
    try {
      const signed = await createUpload(workspaceId);
      if ("error" in signed) {
        if (!controller.signal.aborted) setUpload({ status: "failed", draft: null, error: signed.error });
        return;
      }
      const { uploadId, url, fields } = signed;
      const body = new FormData();
      for (const [name, value] of Object.entries(fields)) body.append(name, value);
      body.append("file", picked);
      const response = await fetch(url, {
        method: "POST",
        body,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(UPLOAD_TIMEOUT_MS)]),
      });
      next = response.ok
        ? { status: "done", draft: { uploadId, idempotencyKey: crypto.randomUUID() } }
        : { status: "failed", draft: null, error: await refusal(response) };
    } catch {
      next = { status: "failed", draft: null, error: FAILED };
    }
    // A newer photo, or Remove, has taken over.
    if (!controller.signal.aborted) setUpload(next);
  }

  return { ...upload, pick, retry: () => pick(file.current) };
}
