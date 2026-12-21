"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { PromptFormState, SignedUpload } from "@/components/studio/form-state";
import { PROMPT_LIMIT } from "@/components/studio/form-state";
import { requireUserId } from "@/lib/auth";
import { confirmUpload, signUpload } from "@/lib/cloudinary/uploads";
import { createChatWithPhoto, getUsage, startGeneration } from "@/lib/data/studio";

const SendPrompt = z.object({
  chatId: z.string().min(1).max(100).optional(),
  prompt: z
    .string("Describe the ad you want.")
    .trim()
    .min(1, "Describe the ad you want.")
    .max(PROMPT_LIMIT, `Keep it under ${PROMPT_LIMIT} characters.`),
  mode: z.enum(["generate", "edit"]),
  variations: z.coerce.number("Pick how many concepts.").int().min(1, "Pick at least 1 concept.").max(4, "Pick 4 concepts or fewer."),
});

const NewChat = z.object({ uploadId: z.uuid(), idempotencyKey: z.uuid() });

const MESSAGES = {
  not_found: "This chat doesn't exist.",
  over_plan: "That's more concepts than your plan allows. Pick fewer.",
  not_connected: "Generation isn't connected yet.",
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

/** Starts a new chat with a photo, or sends a follow-up. A public endpoint: check the user, then the input. */
export async function sendPrompt(_previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
  const userId = await requireUserId();

  const parsed = SendPrompt.safeParse({
    chatId: formData.get("chatId") || undefined,
    prompt: formData.get("prompt"),
    mode: formData.get("mode") ?? "generate",
    variations: formData.get("variations") ?? 1,
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check your prompt.", field: "prompt" };
  }

  const { chatId, ...prompt } = parsed.data;
  const result = chatId
    ? await startGeneration(userId, { ...prompt, chatId })
    : await startChat(userId, prompt, formData);
  if (result.ok) {
    refresh();
    redirect(`/chat/${result.chatId}`);
  }
  return { status: "error", message: MESSAGES[result.error] };
}

/** Checks the photo with Cloudinary first, and only then saves the chat with it. */
async function startChat(userId: string, input: { prompt: string; variations: number }, formData: FormData) {
  const draft = NewChat.safeParse({
    uploadId: formData.get("uploadId"),
    idempotencyKey: formData.get("idempotencyKey"),
  });
  if (!draft.success) return { ok: false, error: "photo_not_found" } as const;

  const usage = await getUsage(userId);
  if (input.variations > usage.maxVariations) return { ok: false, error: "over_plan" } as const;

  const confirmed = await confirmUpload(userId, draft.data.uploadId);
  if (!confirmed.ok) return confirmed;
  return createChatWithPhoto(userId, confirmed.photo, {
    prompt: input.prompt,
    idempotencyKey: draft.data.idempotencyKey,
  });
}
