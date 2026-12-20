// The studio's data functions. Every one takes userId and only sees that user's rows,
// so "not yours" and "not found" look the same (invariant 1).
// Today they read the sample in ./sample.ts. With the database, only this file changes.

import { BROKEN_CHAT_ID, SAMPLE_USER_ID, sampleChats, sampleUsage, type SampleChat } from "./sample";
import type { Chat, ChatSummary, StartGenerationInput, StartGenerationResult, Usage } from "./types";

/**
 * Whose sample rows a signed-in user reads. In development every signed-in user reads
 * as the sample owner, so the studio has something to show. The other user's chat still
 * isn't theirs. In production a user reads only their own (prompts/03-auth.md).
 * Leaves with the database.
 */
function sampleOwner(userId: string) {
  return process.env.NODE_ENV === "development" ? SAMPLE_USER_ID : userId;
}

function lastActivity(chat: SampleChat) {
  return chat.messages.at(-1)?.createdAt ?? new Date(0);
}

function thumbnailOf(chat: SampleChat) {
  for (const message of [...chat.messages].reverse()) {
    const first = message.generation?.assets[0];
    if (first) return first.url;
  }
  return chat.product?.url ?? null;
}

/** The user's chats, newest first. */
export async function listChats(userId: string): Promise<ChatSummary[]> {
  const ownerId = sampleOwner(userId);
  return sampleChats
    .filter((chat) => chat.ownerId === ownerId)
    .sort((a, b) => lastActivity(b).getTime() - lastActivity(a).getTime())
    .map((chat) => ({
      id: chat.id,
      title: chat.title,
      thumbnailUrl: thumbnailOf(chat),
      updatedAt: lastActivity(chat),
    }));
}

/** One chat with its messages, or null when it doesn't exist or isn't the user's. */
export async function getChat(userId: string, chatId: string): Promise<Chat | null> {
  if (chatId === BROKEN_CHAT_ID) throw new Error("Sample failure: this chat can't be loaded.");
  const chat = sampleChats.find((c) => c.id === chatId && c.ownerId === sampleOwner(userId));
  if (!chat) return null;
  return { id: chat.id, title: chat.title, product: chat.product, selectedAssetId: chat.selectedAssetId, messages: chat.messages };
}

/** This month's generations used and allowed. */
export async function getUsage(userId: string): Promise<Usage> {
  return sampleUsage[sampleOwner(userId)] ?? { plan: "free", used: 0, limit: 10, maxVariations: 2 };
}

/** Starts a generation. Nothing is connected yet, so it always says so and changes nothing. */
export async function startGeneration(
  userId: string,
  input: StartGenerationInput,
): Promise<StartGenerationResult> {
  if (input.chatId && !sampleChats.some((c) => c.id === input.chatId && c.ownerId === sampleOwner(userId))) {
    return { ok: false, error: "not_found" };
  }
  const usage = await getUsage(userId);
  if (input.variations > usage.maxVariations) return { ok: false, error: "over_plan" };
  return { ok: false, error: "not_connected" };
}
