import Link from "next/link";
import { Ellipsis, ImageIcon } from "lucide-react";
import type { ChatSummary } from "@/lib/data/types";
import { IconButton } from "@/components/ui/icon-button";
import { ImageTile } from "@/components/ui/image-tile";
import { cx } from "@/components/ui/cx";

type ChatListItemProps = {
  chat: ChatSummary;
  /** Already formatted, for example "10:24" or "Oct 26". */
  time: string;
  active?: boolean;
  onNavigate?: () => void;
};

/** One recent chat: thumbnail, title and time. The current one is mint. */
export function ChatListItem({ chat, time, active = false, onNavigate }: ChatListItemProps) {
  return (
    <li
      className={cx(
        "group relative flex items-center gap-2.5 rounded-md px-2 py-2.5 transition",
        active ? "bg-mint" : "within-hovered:bg-sand",
      )}
    >
      {chat.thumbnailUrl ? (
        <ImageTile src={chat.thumbnailUrl} alt="" sizes="64px" className="size-14 shrink-0 md:size-15" />
      ) : (
        <span className="grid size-14 shrink-0 place-items-center rounded-md bg-sand md:size-15">
          <ImageIcon aria-hidden className="size-5 text-ink-muted" strokeWidth={1.75} />
        </span>
      )}
      <Link
        href={`/chat/${chat.id}`}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className="min-w-0 flex-1 outline-none after:absolute after:inset-0 after:rounded-md focused:after:ring-2 focused:after:ring-teal"
      >
        <span className="block truncate text-body font-medium">{chat.title}</span>
        <span className="block font-mono text-sm text-ink-muted">{time}</span>
      </Link>
      <IconButton
        label={`Options for ${chat.title} (coming soon)`}
        variant="plain"
        icon={<Ellipsis strokeWidth={1.75} />}
        disabled
        className="relative -mr-1"
      />
    </li>
  );
}
