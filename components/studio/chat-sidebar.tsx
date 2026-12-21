"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import type { ChatSummary } from "@/lib/data/types";
import { FREE_HISTORY_DAYS } from "@/lib/plans";
import { buttonClasses } from "@/components/ui/button";
import { cx, focusRing } from "@/components/ui/cx";
import { AccountMenu } from "./account-menu";
import { ChatListItem } from "./chat-list-item";
import type { DeleteChatAction } from "./form-state";
import { formatListTime } from "./format";

type ChatSidebarProps = {
  chats: ChatSummary[];
  /** How many older chats the open plan doesn't show. */
  hidden?: number;
  /** The request time, so "today" means the same thing on the server and in the browser. */
  now: Date;
  /** True while a team is open. */
  team?: boolean;
  onNavigate?: () => void;
  deleteChat: DeleteChatAction;
};

/** New chat, the user's recent chats, then the account menu. The current chat comes from the URL. */
export function ChatSidebar({ chats, hidden = 0, now, team = false, onNavigate, deleteChat }: ChatSidebarProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Chats" className="flex h-full min-h-0 flex-col gap-5">
      <Link
        href="/"
        onClick={onNavigate}
        className={buttonClasses({ variant: "ghost", className: "w-full border-[1.5px] border-ink/70 [&_svg]:size-5" })}
      >
        <Plus aria-hidden strokeWidth={1.75} />
        New chat
      </Link>

      <div className="flex min-h-0 flex-1 flex-col">
        <h2 className="border-b border-line-soft pb-3 font-mono text-sm uppercase tracking-label text-ink-muted">Recent</h2>
        {chats.length === 0 ? (
          <p className="py-4 text-sm text-ink-muted">{team ? "No team chats yet." : "No chats yet."} Start one with New chat.</p>
        ) : (
          <ul className="-mx-2 flex min-h-0 flex-1 flex-col divide-y divide-line-soft overflow-y-auto px-2 py-3">
            {chats.map((chat) => (
              <ChatListItem
                key={chat.id}
                chat={chat}
                time={formatListTime(chat.updatedAt, now)}
                active={pathname === `/chat/${chat.id}`}
                onNavigate={onNavigate}
                team={team}
                deleteChat={deleteChat}
              />
            ))}
          </ul>
        )}
        {hidden > 0 ? (
          <p className="border-t border-line-soft pt-3 text-sm text-ink-muted">
            {hidden} {hidden === 1 ? "chat is" : "chats are"} older than {FREE_HISTORY_DAYS} days.{" "}
            <Link href="/pricing" onClick={onNavigate} className={cx("rounded-sm text-ink underline underline-offset-4", focusRing)}>
              Upgrade to see {hidden === 1 ? "it" : "them"}
            </Link>
          </p>
        ) : null}
      </div>

      <div className="border-t border-line-soft pt-3">
        <AccountMenu variant="sidebar" />
      </div>
    </nav>
  );
}
