// The studio's data functions, read from Postgres (prompts/04-database.md).
// Every one takes the caller and filters by their open workspace, so "not in this workspace" and
// "not found" look the same (invariant 1). userId is only written, to say who made a row.
// Rows are mapped to the view types in ./types, so components never see the database.

import { z } from "zod";
import { db } from "@/prisma/db";
import { editInstruction } from "@/lib/actions/edit";
import { LimitReached } from "@/lib/data/usage";
import { PLANS } from "@/lib/plans";
import type { ConfirmedPhoto } from "@/lib/cloudinary/uploads";
import type { ImageSize } from "@/lib/cloudinary/urls";
import {
  AccountDeleted,
  currentAttempts,
  currentMonth,
  findAd,
  isUniqueViolation,
  queueAds,
  queueEdit,
  requireLiveUser,
} from "@/lib/jobs/transitions";
import { chatIsOpen, historyStart, lockOpenChat } from "./history";
import { adPictures, imageUrl } from "./images";
import type {
  Ad,
  Asset,
  AdAction,
  Caller,
  Chat,
  ChatSummary,
  EditInput,
  Generation,
  GenerationStatus,
  Member,
  Message,
  SendInput,
  SendResult,
  Usage,
} from "./types";

const RowId = z.uuid();

type AssetRow = { id: string; publicId: string; width: number; height: number };

function toAsset(row: AssetRow, alt: string, size: ImageSize): Asset {
  return { id: row.id, url: imageUrl(row.publicId, size), alt, width: row.width, height: row.height };
}

/** The status one reply shows for all of a message's jobs. */
function overallStatus(statuses: GenerationStatus[]): GenerationStatus {
  if (statuses.every((s) => s === "queued")) return "queued";
  if (statuses.some((s) => s === "queued" || s === "running")) return "running";
  if (statuses.some((s) => s === "succeeded")) return "succeeded";
  return "failed";
}

/** The assistant's line, derived from its jobs (docs/data-model.md §1: never stored). */
function replyText(status: GenerationStatus, ads: Ad[], action: AdAction): string {
  if (action !== "generate" && status === "running") return "On it. Making the new version now.";
  if (action !== "generate" && status === "succeeded") return "Here is the new version.";
  const many = ads.length > 1;
  const done = ads.filter((ad) => ad.status === "succeeded").length;
  switch (status) {
    case "queued":
      return "You're in line. I'll start in a moment.";
    case "running":
      return many ? `On it. Making ${ads.length} ads now.` : "On it. Making your ad now.";
    case "succeeded":
      if (done === ads.length) return many ? `Here are ${done} ad concepts.` : "Here is an ad concept.";
      return `${done === 1 ? "Here is 1 ad" : `Here are ${done} ads`}. ${ads.length - done === 1 ? "The other one" : "The others"} didn't work.`;
    case "failed":
      return "That didn't work.";
  }
}

const ACTION_NAMES: Record<Exclude<AdAction, "generate">, string> = {
  edit: "Edit",
  background: "Background",
  remove: "Remove",
};

/** For messages saved before ads could be made (prompts/05-uploads.md). */
const SAVED_REPLY = "Your photo and prompt are saved. Send a prompt to make ads.";

/** A chat can be deleted by the person who started it, or by an admin of its team. */
export function mayDelete(caller: Caller & { isAdmin?: boolean }, authorId: string): boolean {
  return authorId === caller.userId || caller.isAdmin === true;
}

/**
 * The open workspace's chats that its plan shows, most recently active first. The thumbnail is the
 * chat's first upload. hidden is how many older ones there are. A chat whose delete didn't finish is
 * still listed, so it can be tried again.
 */
export async function listChats(caller: Member & { isAdmin?: boolean }): Promise<{ chats: ChatSummary[]; hidden: number }> {
  const { workspaceId } = caller;
  const start = historyStart(caller);
  const all = db.orm.public.Chat.where({ workspaceId });
  const hidden = start ? (await all.where((c) => c.updatedAt.lt(start)).select("id").all()).length : 0;
  const chats = await (start ? all.where((c) => c.updatedAt.gte(start)) : all)
    .select("id", "title", "updatedAt", "userId", "deletedAt")
    .include("assets", (assets) =>
      assets
        .where({ kind: "upload" })
        .select("publicId")
        .orderBy([(a) => a.createdAt.asc(), (a) => a.id.asc()])
        .limit(1),
    )
    .orderBy((c) => c.updatedAt.desc())
    .all();

  return {
    hidden,
    chats: chats.map((chat) => ({
      id: chat.id,
      title: chat.title,
      thumbnailUrl: chat.assets[0] ? imageUrl(chat.assets[0].publicId, "thumb") : null,
      updatedAt: chat.updatedAt,
      canDelete: mayDelete(caller, chat.userId),
      deleting: chat.deletedAt !== null,
    })),
  };
}

/**
 * One chat with its messages. Null when the id is malformed, unknown or in another workspace, and
 * "older" when it is theirs but last active before their plan's history starts.
 */
export async function getChat(caller: Member, chatId: string): Promise<Chat | "older" | null> {
  if (!RowId.safeParse(chatId).success) return null;

  const chat = await db.orm.public.Chat.where({ id: chatId, workspaceId: caller.workspaceId, deletedAt: null })
    .include("assets", (assets) =>
      assets
        .where({ kind: "upload" })
        .orderBy([(a) => a.createdAt.asc(), (a) => a.id.asc()])
        .limit(1),
    )
    .include("messages", (messages) =>
      messages
        .include("photoAsset")
        .orderBy([(m) => m.createdAt.asc(), (m) => m.id.asc()])
        .include("generations", (generations) =>
          generations.include("result"),
        ),
    )
    .include("generations", (generations) => generations.where({ action: "fill" }).include("result"))
    .first();
  if (!chat) return null;
  const start = historyStart(caller);
  if (start && chat.updatedAt < start) return "older";

  const upload = chat.assets[0];
  // Each ad's newest 16:9 job.
  const fills = new Map(currentAttempts(chat.generations).map((job) => [job.sourceAssetId, job]));
  const view: Message[] = [];
  let adNumber = 0;
  // Every finished image so far, and the ad it goes back to. An edit is always newer than its source.
  const originals = new Map<string, { id: string; name: string }>();

  for (const [index, message] of chat.messages.entries()) {
    const { action } = message;
    const source = message.sourceAssetId ? (originals.get(message.sourceAssetId) ?? null) : null;
    view.push({
      id: message.id,
      role: "user",
      authorId: message.userId,
      sender: null,
      text: message.text ?? (action === "background" ? "Surprise me with a new background." : ""),
      label: action === "generate" ? null : [ACTION_NAMES[action], source?.name].filter(Boolean).join(" · "),
      createdAt: message.createdAt,
      photo: message.photoAsset ? toAsset(message.photoAsset, `Product photo for ${chat.title}`, "thumb") : null,
      generation: null,
    });
    if (message.generations.length === 0) {
      // No jobs yet: say so under the newest message, or it looks stuck.
      if (index === chat.messages.length - 1) {
        view.push({
          id: `${message.id}-reply`,
          role: "assistant",
          authorId: null,
          sender: null,
          text: SAVED_REPLY,
          label: null,
          createdAt: message.createdAt,
          photo: null,
          generation: null,
        });
      }
      continue;
    }

    const ads = currentAttempts(message.generations).map(
      (job): Ad => {
        const { result } = job;
        const original = action !== "generate" ? source : result ? { id: result.id, name: `Ad ${++adNumber}` } : null;
        if (result && original) originals.set(result.id, original);
        const fill = result ? fills.get(result.id) : undefined;
        const name = action === "generate" ? original?.name : `${ACTION_NAMES[action]} of ${original?.name ?? "an ad"}`;
        return {
          id: job.id,
          status: job.status,
          asset: result ? toAsset(result, `${name} for ${chat.title}`, "full") : null,
          error: job.error,
          action,
          headline: result?.headline ?? null,
          pictures: result
            ? adPictures(
                { publicId: result.publicId, headline: result.headline, title: chat.title, name: original?.name ?? "ad", action },
                fill?.result?.publicId ?? null,
              )
            : null,
          fill: fill ? { id: fill.id, status: fill.status, error: fill.error } : null,
          originalId: original?.id ?? null,
          originalName: original?.name ?? null,
        };
      },
    );
    const status = overallStatus(ads.map((ad) => ad.status));
    const generation: Generation = { id: message.id, status, ads };
    view.push({
      id: `${message.id}-reply`,
      role: "assistant",
      authorId: null,
      sender: null,
      text: replyText(status, ads, action),
      label: null,
      createdAt: message.createdAt,
      photo: null,
      generation,
    });
  }

  return {
    id: chat.id,
    title: chat.title,
    product: upload ? toAsset(upload, `Product photo for ${chat.title}`, "full") : null,
    selectedAssetId: chat.selectedAssetId,
    messages: view,
  };
}

/** The workspace's generations used and allowed this UTC month. A team's members share one count. */
export async function getUsage(caller: Member): Promise<Usage> {
  const row = await db.orm.public.UsageMonth.where({ workspaceId: caller.workspaceId, month: currentMonth() }).select("used").first();
  const { generations: limit, variations } = PLANS[caller.plan];
  const used = row?.used ?? 0;
  // A downgrade can leave used above the limit.
  return { plan: caller.plan, used, limit, left: Math.max(limit - used, 0), maxVariations: variations };
}

const TITLE_LENGTH = 60;

/** The first prompt on one line, cut at a word boundary (docs/data-model.md §3). */
export function titleFromPrompt(prompt: string): string {
  const line = prompt.replace(/\s+/g, " ").trim();
  const characters = Array.from(line);
  if (characters.length <= TITLE_LENGTH) return line;
  const cut = characters.slice(0, TITLE_LENGTH).join("");
  const lastSpace = cut.lastIndexOf(" ");
  return `${lastSpace > 0 ? cut.slice(0, lastSpace) : cut}…`;
}

/** Runs a send's transaction. A repeat of the same key returns the chat it was saved in. */
async function saveOnce(
  { workspaceId }: Caller,
  idempotencyKey: string,
  save: Parameters<typeof db.transaction<SendResult>>[0],
): Promise<SendResult> {
  try {
    return await db.transaction(save);
  } catch (error) {
    if (error instanceof AccountDeleted) return { ok: false, error: "account_deleted" };
    if (error instanceof LimitReached) return { ok: false, error: "limit_reached" };
    if (!isUniqueViolation(error)) throw error;
    // A double click trips the photo's unique id before the message's key, so any
    // unique violation looks for this workspace's message first.
    const sent = await db.orm.public.Message.where({ workspaceId, idempotencyKey }).select("chatId").first();
    return sent ? { ok: true, chatId: sent.chatId, jobIds: [] } : { ok: false, error: "photo_used" };
  }
}

/**
 * Saves a new chat with its photo, first prompt and waiting ads, all or nothing. Pass only a
 * photo that confirmUpload returned for this same caller.
 */
export async function createChatWithPhoto(caller: Member, photo: ConfirmedPhoto, input: SendInput): Promise<SendResult> {
  const { userId, workspaceId } = caller;
  if (input.concepts > PLANS[caller.plan].variations) return { ok: false, error: "too_many_concepts" };
  return saveOnce(caller, input.idempotencyKey, async (tx) => {
    await requireLiveUser(tx, userId);
    const chat = await tx.orm.public.Chat.create({ userId, workspaceId, title: titleFromPrompt(input.prompt) });
    const asset = await tx.orm.public.Asset.create({ chatId: chat.id, userId, workspaceId, kind: "upload", ...photo });
    const message = await tx.orm.public.Message.create({
      chatId: chat.id,
      userId,
      workspaceId,
      action: "generate",
      text: input.prompt,
      photoAssetId: asset.id,
      idempotencyKey: input.idempotencyKey,
    });
    const jobIds = await queueAds(tx, caller, { ...message, text: input.prompt }, asset.id, input.concepts);
    return { ok: true, chatId: chat.id, jobIds };
  });
}

/** Saves a prompt in a chat with its waiting ads, made from the chat's product photo. */
export async function sendInChat(caller: Member, chatId: string, input: SendInput): Promise<SendResult> {
  const { userId, workspaceId } = caller;
  if (!RowId.safeParse(chatId).success) return { ok: false, error: "not_found" };
  if (input.concepts > PLANS[caller.plan].variations) return { ok: false, error: "too_many_concepts" };
  return saveOnce(caller, input.idempotencyKey, async (tx) => {
    if (!(await chatIsOpen(tx, caller, chatId))) return { ok: false, error: "not_found" };
    await requireLiveUser(tx, userId);
    if (!(await lockOpenChat(tx, caller, chatId))) return { ok: false, error: "not_found" };
    const photo = await tx.orm.public.Asset.where({ chatId, workspaceId, kind: "upload" })
      .select("id")
      .orderBy([(a) => a.createdAt.asc(), (a) => a.id.asc()])
      .first();
    if (!photo) return { ok: false, error: "not_found" };
    const message = await tx.orm.public.Message.create({
      chatId,
      userId,
      workspaceId,
      action: "generate",
      text: input.prompt,
      idempotencyKey: input.idempotencyKey,
    });
    const jobIds = await queueAds(tx, caller, { ...message, text: input.prompt }, photo.id, input.concepts);
    // Nothing selected, so the preview shows the new ads and the first to finish is picked.
    await tx.orm.public.Chat.where({ id: chatId, workspaceId }).updateAll({ selectedAssetId: null, updatedAt: new Date() });
    return { ok: true, chatId, jobIds };
  });
}

/**
 * Saves an edit of one ad in the chat with its waiting job. The ad must be a finished one in this
 * same chat. It stays selected while the new version is made, so complete() can move on from it.
 */
export async function editInChat(caller: Member, chatId: string, input: EditInput): Promise<SendResult> {
  const { userId, workspaceId } = caller;
  const { action, sourceAssetId, idempotencyKey } = input;
  if (!RowId.safeParse(chatId).success) return { ok: false, error: "not_found" };
  if (!RowId.safeParse(sourceAssetId).success) return { ok: false, error: "ad_not_found" };
  const prompt = editInstruction(action, input.prompt);
  if (!prompt) return { ok: false, error: "nothing_to_remove" };

  return saveOnce(caller, idempotencyKey, async (tx) => {
    if (!(await chatIsOpen(tx, caller, chatId))) return { ok: false, error: "ad_not_found" };
    await requireLiveUser(tx, userId);
    if (!(await lockOpenChat(tx, caller, chatId))) return { ok: false, error: "ad_not_found" };
    const source = await findAd(tx, caller, sourceAssetId);
    if (source?.chatId !== chatId) return { ok: false, error: "ad_not_found" };
    const message = await tx.orm.public.Message.create({
      chatId,
      userId,
      workspaceId,
      action,
      text: input.prompt || null,
      sourceAssetId,
      idempotencyKey,
    });
    const jobId = await queueEdit(tx, caller, message, { action, sourceAssetId, prompt, direction: source.direction });
    await tx.orm.public.Chat.where({ id: chatId, workspaceId }).updateAll({
      selectedAssetId: sourceAssetId,
      updatedAt: new Date(),
    });
    return { ok: true, chatId, jobIds: [jobId] };
  });
}

/** Shows another version. False when the chat or the ad is unknown, in another chat or in another workspace. */
export async function selectAsset(caller: Member, chatId: string, assetId: string): Promise<boolean> {
  const { workspaceId } = caller;
  if (!RowId.safeParse(chatId).success || !RowId.safeParse(assetId).success) return false;
  const ad = await findAd(db, caller, assetId);
  if (ad?.chatId !== chatId || !(await chatIsOpen(db, caller, chatId))) return false;
  return (await db.orm.public.Chat.where({ id: chatId, workspaceId }).updateAndCount({ selectedAssetId: ad.id })) === 1;
}

/** The state of one message's ads, for the studio's poll. Null when unknown or in another workspace. */
export async function getAdStates(caller: Caller, messageId: string) {
  if (!RowId.safeParse(messageId).success) return null;
  const message = await db.orm.public.Message.where({ id: messageId, workspaceId: caller.workspaceId })
    .select("id")
    .include("generations", (jobs) => jobs.select("id", "idempotencyKey", "status", "createdAt", "startedAt"))
    .first();
  return message ? currentAttempts(message.generations) : null;
}

/** The stored image of one ad, to try a headline on. Null when unknown, not an ad or in another workspace. */
export async function getAdImage(caller: Caller, assetId: string): Promise<{ publicId: string } | null> {
  const ad = RowId.safeParse(assetId).success ? await findAd(db, caller, assetId) : null;
  if (ad && !(await db.orm.public.Chat.where({ id: ad.chatId, deletedAt: null }).select("id").first())) return null;
  return ad && { publicId: ad.publicId };
}

/** Changes an ad's headline, or removes it with null. The image itself never changes (invariant 6). */
export async function saveHeadline(caller: Member, assetId: string, headline: string | null): Promise<boolean> {
  const { workspaceId } = caller;
  const ad = RowId.safeParse(assetId).success ? await findAd(db, caller, assetId) : null;
  if (!ad || !(await chatIsOpen(db, caller, ad.chatId))) return false;
  return (await db.orm.public.Asset.where({ id: ad.id, workspaceId, kind: "result" }).updateAndCount({ headline })) === 1;
}

/** The state of one 16:9 fill, for the studio's poll. Null when unknown or in another workspace. */
export async function getFillState({ workspaceId }: Caller, jobId: string) {
  if (!RowId.safeParse(jobId).success) return null;
  return db.orm.public.Generation.where({ id: jobId, workspaceId, action: "fill" })
    .select("id", "status", "createdAt", "startedAt")
    .first();
}
