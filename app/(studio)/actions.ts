"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { PromptFormState, SignedUpload } from "@/components/studio/form-state";
import { PROMPT_LIMIT } from "@/components/studio/form-state";
import { requireUserId } from "@/lib/auth";
import { confirmUpload, signUpload } from "@/lib/cloudinary/uploads";
import { createChatWithPhoto, sendInChat } from "@/lib/data/studio";
import type { SendInput } from "@/lib/data/types";
import { runJobs } from "@/lib/jobs/run";
import { queueRetry } from "@/lib/jobs/transitions";

const SendPrompt = z.object({
  chatId: z.string().min(1).max(100).optional(),
  prompt: z
    .string("Describe the ad you want.")
    .trim()
    .min(1, "Describe the ad you want.")
    .max(PROMPT_LIMIT, `Keep it under ${PROMPT_LIMIT} characters.`),
  mode: z.enum(["generate", "edit"]),
});

const Key = z.uuid();

const MESSAGES = {
  not_found: "This chat doesn't exist.",
  edit_not_connected: "Editing an ad isn't connected yet. Tap Edit again to make new ads.",
  not_sent: "That didn't send. Try again.",
  photo_not_found: "We can't find that photo. Add it again.",
  photo_unsupported: "That photo can't be used. Pick a JPG, PNG or WebP up to 10 MB.",
  photo_unavailable: "Couldn't check your photo. Try again.",
  photo_used: "This photo is already in another chat. Add it again.",
  account_deleted: "This account is being deleted.",
};

/** Signs one photo upload to a private address the server picks in the user's own folder. */
export async function createUpload(): Promise<SignedUpload> {
  const userId = await requireUserId();
  return signUpload(userId);
}

/** Starts a new chat with a photo, or sends a prompt in one. A public endpoint: check the user, then the input. */
export async function sendPrompt(_previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
  const userId = await requireUserId();

  const parsed = SendPrompt.safeParse({
    chatId: formData.get("chatId") || undefined,
    prompt: formData.get("prompt"),
    mode: formData.get("mode") ?? "generate",
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check your prompt.", field: "prompt" };
  }
  const { chatId, prompt, mode } = parsed.data;
  if (mode === "edit") return { status: "error", message: MESSAGES.edit_not_connected };

  const key = Key.safeParse(formData.get("idempotencyKey"));
  // A new chat's key comes with its uploaded photo.
  if (!key.success) return { status: "error", message: chatId ? MESSAGES.not_sent : MESSAGES.photo_not_found };
  const input = { prompt, idempotencyKey: key.data };

  const result = chatId ? await sendInChat(userId, chatId, input) : await startChat(userId, input, formData);
  if (!result.ok) return { status: "error", message: MESSAGES[result.error] };

  if (result.jobIds.length > 0) after(() => runJobs(userId, result.jobIds));
  refresh();
  if (chatId === result.chatId) return { status: "sent" };
  redirect(`/chat/${result.chatId}`);
}

/** Checks the photo with Cloudinary first, and only then saves the chat with it. */
async function startChat(userId: string, input: SendInput, formData: FormData) {
  const uploadId = z.uuid().safeParse(formData.get("uploadId"));
  if (!uploadId.success) return { ok: false, error: "photo_not_found" } as const;
  const confirmed = await confirmUpload(userId, uploadId.data);
  if (!confirmed.ok) return confirmed;
  return createChatWithPhoto(userId, confirmed.photo, input);
}

/** Makes one failed ad again, in its place. The other ads stay. */
export async function retryAd(_previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
  const userId = await requireUserId();
  const adId = z.uuid().safeParse(formData.get("adId"));
  const result = adId.success ? await queueRetry(userId, adId.data) : ({ ok: false, error: "not_found" } as const);
  if (!result.ok) {
    return { status: "error", message: result.error === "not_found" ? "This ad can't be retried." : MESSAGES[result.error] };
  }
  const { jobId } = result;
  if (jobId) after(() => runJobs(userId, [jobId]));
  refresh();
  return { status: "sent" };
}
