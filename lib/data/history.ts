// How far back a workspace's plan can see (prompts/11-billing.md). Older chats are hidden, never deleted.

import type { Member } from "@/lib/data/types";
import { hasFeature } from "@/lib/entitlements";
import { FREE_HISTORY_DAYS } from "@/lib/plans";
import type { db } from "@/prisma/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Chats last active before this are hidden. Null when the plan shows them all. */
export function historyStart({ plan }: Member, now = new Date()): Date | null {
  return hasFeature(plan, "full_history") ? null : new Date(now.getTime() - FREE_HISTORY_DAYS * DAY_MS);
}

/** True when the chat is in the open workspace and its plan shows it. Every write to a chat asks this. */
export async function chatIsOpen(tx: Pick<Tx, "orm">, member: Member, chatId: string): Promise<boolean> {
  const chat = await tx.orm.public.Chat.where({ id: chatId, workspaceId: member.workspaceId }).select("updatedAt").first();
  const start = historyStart(member);
  return Boolean(chat && (!start || chat.updatedAt >= start));
}
