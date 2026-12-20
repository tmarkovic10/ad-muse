// The studio's data functions, read from Postgres (prompts/04-database.md).
// Every one takes userId and filters by it, so "not yours" and "not found" look the same (invariant 1).
// Rows are mapped to the view types in ./types, so components never see the database.

import { z } from "zod";
import { db } from "@/prisma/db";
import { PLANS } from "@/lib/plans";
import { imageUrl } from "./images";
import type {
  Asset,
  Chat,
  ChatSummary,
  Generation,
  GenerationStatus,
  Message,
  StartGenerationInput,
  StartGenerationResult,
  Usage,
} from "./types";

const ChatId = z.uuid();

/** The first day of this UTC calendar month, as Postgres's date ("2026-12-01"). */
function currentMonth(now = new Date()) {
  return `${now.toISOString().slice(0, 7)}-01`;
}

type AssetRow = { id: string; publicId: string; width: number; height: number };

function toAsset(row: AssetRow, alt: string): Asset {
  return { id: row.id, url: imageUrl(row.publicId), alt, width: row.width, height: row.height };
}

/** The status one reply shows for all of a message's jobs. */
function overallStatus(statuses: GenerationStatus[]): GenerationStatus {
  if (statuses.every((s) => s === "queued")) return "queued";
  if (statuses.some((s) => s === "queued" || s === "running")) return "running";
  if (statuses.some((s) => s === "succeeded")) return "succeeded";
  return "failed";
}

/** The assistant's line, derived from its jobs (docs/data-model.md §1: never stored). */
function replyText(status: GenerationStatus, count: number): string {
  switch (status) {
    case "queued":
      return "You're in line. I'll start in a moment.";
    case "running":
      return count === 1 ? "On it. Making your ad now." : `On it. Making ${count} versions now.`;
    case "succeeded":
      return count === 1 ? "Here is an ad concept." : `Here are ${count} ad concepts.`;
    case "failed":
      return "That didn't work. Your credits were refunded.";
  }
}

/** The user's chats, most recently active first. The thumbnail is the chat's first upload. */
export async function listChats(userId: string): Promise<ChatSummary[]> {
  const chats = await db.orm.public.Chat.where({ userId })
    .select("id", "title", "updatedAt")
    .include("assets", (assets) =>
      assets
        .where({ kind: "upload" })
        .select("publicId")
        .orderBy([(a) => a.createdAt.asc(), (a) => a.id.asc()])
        .limit(1),
    )
    .orderBy((c) => c.updatedAt.desc())
    .all();

  return chats.map((chat) => ({
    id: chat.id,
    title: chat.title,
    thumbnailUrl: chat.assets[0] ? imageUrl(chat.assets[0].publicId) : null,
    updatedAt: chat.updatedAt,
  }));
}

/** One chat with its messages, or null when the id is malformed, unknown or another user's. */
export async function getChat(userId: string, chatId: string): Promise<Chat | null> {
  if (!ChatId.safeParse(chatId).success) return null;

  const chat = await db.orm.public.Chat.where({ id: chatId, userId })
    .include("assets", (assets) =>
      assets
        .where({ kind: "upload" })
        .orderBy([(a) => a.createdAt.asc(), (a) => a.id.asc()])
        .limit(1),
    )
    .include("messages", (messages) =>
      messages
        .orderBy([(m) => m.createdAt.asc(), (m) => m.id.asc()])
        .include("generations", (generations) =>
          generations.orderBy([(g) => g.createdAt.asc(), (g) => g.id.asc()]).include("result"),
        ),
    )
    .first();
  if (!chat) return null;

  const upload = chat.assets[0];
  const view: Message[] = [];
  let adNumber = 0;

  for (const message of chat.messages) {
    view.push({
      id: message.id,
      role: "user",
      text: message.text ?? "",
      createdAt: message.createdAt,
      generation: null,
    });
    if (message.generations.length === 0) continue;

    const status = overallStatus(message.generations.map((g) => g.status));
    const assets = message.generations.flatMap((g) => (g.result ? [g.result] : []));
    const generation: Generation = {
      id: message.id,
      status,
      variations: message.generations.length,
      assets: assets.map((asset) => toAsset(asset, `Ad ${++adNumber} for ${chat.title}`)),
      refunded: status === "failed",
    };
    view.push({
      id: `${message.id}-reply`,
      role: "assistant",
      text: replyText(status, message.generations.length),
      createdAt: message.createdAt,
      generation,
    });
  }

  return {
    id: chat.id,
    title: chat.title,
    product: upload ? toAsset(upload, `Product photo for ${chat.title}`) : null,
    selectedAssetId: chat.selectedAssetId,
    messages: view,
  };
}

/** This UTC month's generations used and allowed. Every user is on Free until billing. */
export async function getUsage(userId: string): Promise<Usage> {
  const row = await db.orm.public.UsageMonth.where({ userId, month: currentMonth() }).select("used").first();
  const plan = PLANS.free;
  return { plan: "free", used: row?.used ?? 0, limit: plan.generations, maxVariations: plan.variations };
}

/** Starts a generation. Nothing is connected yet, so it always says so and changes nothing. */
export async function startGeneration(userId: string, input: StartGenerationInput): Promise<StartGenerationResult> {
  if (input.chatId) {
    const valid = ChatId.safeParse(input.chatId).success;
    const chat = valid ? await db.orm.public.Chat.where({ id: input.chatId, userId }).select("id").first() : null;
    if (!chat) return { ok: false, error: "not_found" };
  }
  const usage = await getUsage(userId);
  if (input.variations > usage.maxVariations) return { ok: false, error: "over_plan" };
  return { ok: false, error: "not_connected" };
}
