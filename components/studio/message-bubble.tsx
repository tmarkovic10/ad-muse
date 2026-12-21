import type { ReactNode } from "react";
import { UserRound } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cx } from "@/components/ui/cx";
import type { Sender } from "@/lib/data/types";

type MessageBubbleProps = {
  role: "user" | "assistant";
  text: string;
  /** Who sent it, in a team's chat. */
  sender?: Sender | null;
  /** A small line above the text, for example "Background · Ad 2". */
  label?: string | null;
  /** Already formatted, for example "10:24". */
  time: string;
  /** Shown under the bubble, for example the variations. */
  children?: ReactNode;
};

/** One chat message: an avatar, a bordered bubble and its time. */
export function MessageBubble({ role, text, sender, label, time, children }: MessageBubbleProps) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2.5 gap-y-3 md:grid-cols-[2.5rem_minmax(0,1fr)] md:gap-x-4">
      <span
        className={cx(
          "grid size-8 place-items-center rounded-full md:size-10",
          role === "user" ? "bg-mint" : "border border-line-soft bg-cream [&_svg]:h-2.5 [&_svg]:w-5 md:[&_svg]:h-3 md:[&_svg]:w-6",
        )}
      >
        {sender ? (
          <span aria-hidden className="font-mono text-xs font-bold">
            {sender.initials}
          </span>
        ) : role === "user" ? (
          <UserRound aria-hidden className="size-4 md:size-5" strokeWidth={1.75} />
        ) : (
          <Logo showWordmark={false} />
        )}
      </span>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-1 rounded-lg border border-line px-4 py-3 md:px-5">
        {sender || label ? (
          <span className="w-full min-w-0 break-words font-mono text-xs uppercase tracking-label text-ink-muted">
            {[sender?.name, label].filter(Boolean).join(" · ")}
          </span>
        ) : null}
        <p className="min-w-0 flex-1 whitespace-pre-line text-body">
          {sender ? null : <span className="sr-only">{role === "user" ? "You: " : "AdMuse: "}</span>}
          {text}
        </p>
        <span className="ml-auto font-mono text-xs text-ink-muted">{time}</span>
      </div>
      {children ? <div className="col-start-2 min-w-0">{children}</div> : null}
    </li>
  );
}
