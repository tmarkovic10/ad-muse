import Link from "next/link";
import { ImageIcon } from "lucide-react";
import type { ChatSummary } from "@/lib/data/types";
import { ImageTile } from "@/components/ui/image-tile";
import { cx } from "@/components/ui/cx";
import { ChatMenu } from "./chat-menu";
import type { DeleteChatAction } from "./form-state";

type ChatListItemProps = {
  chat: ChatSummary;
  /** Already formatted, for example "10:24" or "Oct 26". */
  time: string;
  active?: boolean;
  onNavigate?: () => void;
  team?: boolean;
  deleteChat: DeleteChatAction;
};

/** One recent chat: thumbnail, title and time. The current one is mint. A half deleted one can't be opened, only deleted again. */
export function ChatListItem({ chat, time, active = false, onNavigate, team = false, deleteChat }: ChatListItemProps) {
  return (
    <li
      className={cx(
        "group relative flex items-center gap-2.5 rounded-md px-2 py-2.5 transition",
        active ? "bg-mint" : !chat.deleting && "within-hovered:bg-sand",
      )}
    >
      {chat.thumbnailUrl ? (
        <ImageTile src={chat.thumbnailUrl} alt="" sizes="64px" className={cx("size-14 shrink-0 md:size-15", chat.deleting && "opacity-50")} />
      ) : (
        <span className="grid size-14 shrink-0 place-items-center rounded-md bg-sand md:size-15">
          <ImageIcon aria-hidden className="size-5 text-ink-muted" strokeWidth={1.75} />
        </span>
      )}
      {chat.deleting ? (
        <div className="min-w-0 flex-1">
          <span className="block truncate text-body font-medium text-ink-muted">{chat.title}</span>
          <span className="block text-sm text-ink-muted">Couldn&apos;t finish deleting.</span>
        </div>
      ) : (
        <Link
          href={`/chat/${chat.id}`}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className="min-w-0 flex-1 outline-none after:absolute after:inset-0 after:rounded-md focused:after:ring-2 focused:after:ring-teal"
        >
          <span className="block truncate text-body font-medium">{chat.title}</span>
          <span className="block font-mono text-sm text-ink-muted">{time}</span>
        </Link>
      )}
      {chat.canDelete ? (
        <ChatMenu chatId={chat.id} title={chat.title} active={active} team={team} deleting={chat.deleting} action={deleteChat} />
      ) : null}
    </li>
  );
}
