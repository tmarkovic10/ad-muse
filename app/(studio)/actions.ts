"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { DeleteChatState, PromptFormState, SignedUpload } from "@/components/studio/form-state";
import { PROMPT_LIMIT } from "@/components/studio/form-state";
import { requireWorkspace } from "@/lib/auth";
import { checkHeadline } from "@/lib/actions/headline";
import { previewUrl } from "@/lib/cloudinary/ad-image";
import { requestEffect } from "@/lib/cloudinary/effects";
import { confirmUpload, signUpload } from "@/lib/cloudinary/uploads";
import { isLeaving } from "@/lib/account/delete";
import { deleteChat as deleteChatData } from "@/lib/data/delete-chat";
import { createChatWithPhoto, editInChat, getAdImage, saveHeadline, selectAsset, sendInChat } from "@/lib/data/studio";
import type { Caller, Member, SendInput, SendResult } from "@/lib/data/types";
import { runJobs } from "@/lib/jobs/run";
import { queueFill, queueRetry } from "@/lib/jobs/transitions";
import { limitText } from "@/lib/limit-text";
import { MIN_VARIATIONS, PLANS } from "@/lib/plans";

const SendPrompt = z.object({
  chatId: z.string().min(1).max(100).optional(),
  prompt: z.string("Describe the ad you want.").trim().max(PROMPT_LIMIT, `Keep it under ${PROMPT_LIMIT} characters.`),
  mode: z.enum(["generate", "edit", "background", "remove"]),
  concepts: z.coerce.number("Pick how many ads to make.").int().min(MIN_VARIATIONS).max(4),
});

/** What to say when the text is empty. A background can do without. */
const EMPTY = {
  generate: "Describe the ad you want.",
  edit: "Describe your edit.",
  background: null,
  remove: "Say what to remove.",
};

const Key = z.uuid();

const MESSAGES = {
  not_found: "This chat doesn't exist.",
  ad_not_found: "Pick an ad first, then try again.",
  nothing_to_remove: "Say what to remove, for example \"the cup\".",
  not_sent: "That didn't send. Try again.",
  photo_not_found: "We can't find that photo. Add it again.",
  photo_unsupported: "That photo can't be used. Pick a JPG, PNG or WebP up to 10 MB.",
  photo_unavailable: "Couldn't check your photo. Try again.",
  photo_used: "This photo is already in another chat. Add it again.",
  account_deleted: "This account is being deleted.",
  still_making: "An ad in this chat is still being made. Try again in a minute.",
  not_deleted: "Couldn't finish deleting this chat. Try again.",
  too_many_concepts: "Your plan doesn't make that many ads at once. Pick fewer, or upgrade.",
  headline_refused: "That headline can't be drawn. Try other words.",
  headline_unchecked: "Couldn't draw your headline. Try again.",
  switched: "You switched accounts in another tab. Reload this page to continue here.",
};

/** A refusal in words. What to say at the limit depends on the plan. */
function explain(caller: Member, error: keyof typeof MESSAGES | "limit_reached"): string {
  return error === "limit_reached" ? limitText(caller.plan) : MESSAGES[error];
}

/**
 * True when the page was drawn for the account or team that is open now. Each tab remembers its own,
 * but the browser has one session cookie, so an old tab could save a new chat in the wrong place.
 * Only compared: what the caller can reach always comes from the session.
 */
function drawnFor(caller: Caller, workspaceId: unknown) {
  return z.string().max(100).safeParse(workspaceId).data === caller.workspaceId;
}

/** Signs one photo upload to a private address the server picks in the open account's folder. */
export async function createUpload(workspaceId: string): Promise<SignedUpload | { error: string }> {
  const caller = await requireWorkspace();
  if (!drawnFor(caller, workspaceId)) return { error: MESSAGES.switched };
  // An unpaid team can't make anything from a photo, so don't store one.
  if (PLANS[caller.plan].generations === 0) return { error: limitText(caller.plan) };
  // An account that is being deleted has had its photos removed already.
  if (await isLeaving(caller.userId)) return { error: MESSAGES.account_deleted };
  return signUpload(caller.workspaceId);
}

/** Starts a new chat with a photo, sends a prompt in one, or edits one of its ads. A public endpoint: check the user, then the input. */
export async function sendPrompt(_previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
  const caller = await requireWorkspace();

  const parsed = SendPrompt.safeParse({
    chatId: formData.get("chatId") || undefined,
    prompt: formData.get("prompt"),
    mode: formData.get("mode") ?? "generate",
    concepts: formData.get("concepts") ?? MIN_VARIATIONS,
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check your prompt.", field: "prompt" };
  }
  const { chatId, prompt, mode, concepts } = parsed.data;
  const empty = EMPTY[mode];
  if (!prompt && empty) return { status: "error", message: empty, field: "prompt" };

  const key = Key.safeParse(formData.get("idempotencyKey"));
  // A new chat's key comes with its uploaded photo.
  if (!key.success) return { status: "error", message: chatId ? MESSAGES.not_sent : MESSAGES.photo_not_found };
  const input = { prompt, idempotencyKey: key.data };

  let result: SendResult | Awaited<ReturnType<typeof startChat>>;
  if (mode !== "generate") {
    const source = z.uuid().safeParse(formData.get("sourceAssetId"));
    if (!chatId || !source.success) return { status: "error", message: MESSAGES.ad_not_found };
    result = await editInChat(caller, chatId, { ...input, action: mode, sourceAssetId: source.data });
  } else {
    const ads = { ...input, concepts };
    result = chatId ? await sendInChat(caller, chatId, ads) : await startChat(caller, ads, formData);
  }
  if (!result.ok) return { status: "error", message: explain(caller, result.error) };

  if (result.jobIds.length > 0) after(() => runJobs(caller, result.jobIds));
  refresh();
  if (chatId === result.chatId) return { status: "sent" };
  redirect(`/chat/${result.chatId}`);
}

/** Checks the photo with Cloudinary first, and only then saves the chat with it. */
async function startChat(caller: Member, input: SendInput, formData: FormData) {
  if (!drawnFor(caller, formData.get("workspaceId"))) return { ok: false, error: "switched" } as const;
  const uploadId = z.uuid().safeParse(formData.get("uploadId"));
  if (!uploadId.success) return { ok: false, error: "photo_not_found" } as const;
  const confirmed = await confirmUpload(caller.workspaceId, uploadId.data);
  if (!confirmed.ok) return confirmed;
  return createChatWithPhoto(caller, confirmed.photo, input);
}

/** Shows another ad or version, and keeps it for the next visit and the next edit. */
export async function selectAd(chatId: string, assetId: string): Promise<void> {
  const caller = await requireWorkspace();
  const ids = z.object({ chatId: z.uuid(), assetId: z.uuid() }).safeParse({ chatId, assetId });
  if (ids.success) await selectAsset(caller, ids.data.chatId, ids.data.assetId);
  refresh();
}

/** Makes one failed ad again, in its place. The other ads stay. */
export async function retryAd(_previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
  const caller = await requireWorkspace();
  const adId = z.uuid().safeParse(formData.get("adId"));
  const result = adId.success ? await queueRetry(caller, adId.data) : ({ ok: false, error: "not_found" } as const);
  if (!result.ok) {
    return { status: "error", message: result.error === "not_found" ? "This ad can't be retried." : explain(caller, result.error) };
  }
  const { jobId } = result;
  if (jobId) after(() => runJobs(caller, [jobId]));
  refresh();
  return { status: "sent" };
}

const HEADLINE_TIMEOUT_MS = 20_000;

/** Puts a headline on one ad, or removes it when the text is empty. Free: it is only drawn in the image's URL. */
export async function setHeadline(_previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
  const caller = await requireWorkspace();
  const input = z.object({ assetId: z.uuid(), headline: z.string().max(1_000) }).safeParse({
    assetId: formData.get("assetId"),
    headline: formData.get("headline"),
  });
  if (!input.success) return { status: "error", message: MESSAGES.ad_not_found };
  const checked = checkHeadline(input.data.headline);
  if (!checked.ok) return { status: "error", message: checked.message, field: "prompt" };
  const { assetId } = input.data;
  const { headline } = checked;

  if (headline) {
    const ad = await getAdImage(caller, assetId);
    if (!ad) return { status: "error", message: MESSAGES.ad_not_found };
    // Draw it once before saving, so a headline Cloudinary refuses never leaves a broken image.
    const drawn = await requestEffect(previewUrl({ publicId: ad.publicId, shape: "4:5", headline }), HEADLINE_TIMEOUT_MS);
    if (drawn.state === "pending") return { status: "error", message: MESSAGES.headline_unchecked };
    if (drawn.state === "refused") return { status: "error", message: MESSAGES.headline_refused };
  }

  if (!(await saveHeadline(caller, assetId, headline))) return { status: "error", message: MESSAGES.ad_not_found };
  refresh();
  return { status: "sent" };
}

/** Starts an ad's paid 16:9 fill, once. A repeat starts nothing and shows the one there is. */
export async function extendAd(_previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
  const caller = await requireWorkspace();
  const assetId = z.uuid().safeParse(formData.get("assetId"));
  const result = assetId.success ? await queueFill(caller, assetId.data) : ({ ok: false, error: "ad_not_found" } as const);
  if (!result.ok) return { status: "error", message: explain(caller, result.error) };
  const { jobId } = result;
  if (jobId) after(() => runJobs(caller, [jobId]));
  refresh();
  return { status: "sent" };
}

/** Deletes one chat with its photo and ads. If it stops halfway, the list offers to try again. */
export async function deleteChat(_previous: DeleteChatState, formData: FormData): Promise<DeleteChatState> {
  const caller = await requireWorkspace();
  const chatId = z.uuid().safeParse(formData.get("chatId"));
  if (!chatId.success) return { status: "error", message: MESSAGES.not_found };
  let error: "not_found" | "still_making" | "not_deleted" | null;
  try {
    const result = await deleteChatData(caller, chatId.data);
    error = result.ok ? null : result.error;
  } catch (reason) {
    console.error("A chat wasn't fully deleted:", reason instanceof Error ? reason.message : "unknown error");
    error = "not_deleted";
  }
  if (error === "still_making") return { status: "error", message: MESSAGES.still_making };
  refresh();
  // Its page is gone, also when only some of it is.
  if (formData.get("active") && error !== "not_found") redirect("/");
  return error ? { status: "error", message: MESSAGES[error] } : { status: "idle" };
}
