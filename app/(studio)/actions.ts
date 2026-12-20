"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { PromptFormState } from "@/components/studio/form-state";
import { PROMPT_LIMIT } from "@/components/studio/form-state";
import { requireUserId } from "@/lib/auth";
import { startGeneration } from "@/lib/data/studio";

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

/** Starts a generation from the prompt box. A public endpoint: check the user, then the input. */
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

  const result = await startGeneration(userId, parsed.data);
  if (result.ok) {
    refresh();
    redirect(`/chat/${result.chatId}`);
  }
  const messages = {
    not_found: "This chat doesn't exist.",
    over_plan: "That's more concepts than your plan allows. Pick fewer.",
    not_connected: "Generation isn't connected yet.",
  };
  return { status: "error", message: messages[result.error] };
}
