// Who sent each prompt in a team's chat (prompts/08-teams.md). Names live in Clerk and are asked
// for on every read, never stored, so a changed name shows at once and a deleted account leaves none.

import { clerkClient } from "@clerk/nextjs/server";
import { withTimeout } from "@/lib/timeout";
import type { Caller, Chat, Sender } from "./types";

const TIMEOUT_MS = 3_000;
/** The most ids Clerk takes in one request. */
const MOST = 100;

/** "Ana Ruiz" → "AR", "ana@shop.com" → "A". */
export function initialsOf(name: string): string {
  const words = name.split("@")[0]!.split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0]!, words.at(-1)!] : words;
  return letters.map((word) => Array.from(word)[0]!.toUpperCase()).join("");
}

async function namesFromClerk(ids: string[]): Promise<Map<string, string>> {
  const clerk = await clerkClient();
  const { data } = await withTimeout(clerk.users.getUserList({ userId: ids, limit: MOST }), TIMEOUT_MS);
  return new Map(
    data.flatMap((user) => {
      const name = user.fullName?.trim() || user.primaryEmailAddress?.emailAddress;
      return name ? [[user.id, name] as const] : [];
    }),
  );
}

/**
 * Names the sender of every prompt in a team's chat. Pass only a chat getChat returned for this
 * caller. People who left the team keep their names. If Clerk can't answer, the chat still opens.
 */
export async function withSenders(caller: Caller, chat: Chat): Promise<Chat> {
  if (caller.workspaceId === caller.userId) return chat;
  const authors = new Set(chat.messages.flatMap((message) => (message.authorId ? [message.authorId] : [])));
  let names = new Map<string, string>();
  try {
    if (authors.size > 0) names = await namesFromClerk([...authors].slice(0, MOST));
  } catch (error) {
    console.error("Clerk couldn't name a chat's senders:", error instanceof Error ? error.message : "unknown error");
  }

  const senderOf = (id: string): Sender => {
    const name = names.get(id) ?? "Teammate";
    return { name: id === caller.userId ? "You" : name, initials: initialsOf(name) };
  };
  return {
    ...chat,
    messages: chat.messages.map((message) => ({ ...message, sender: message.authorId ? senderOf(message.authorId) : null })),
  };
}
