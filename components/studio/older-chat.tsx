import Link from "next/link";
import { History } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { StudioPanel } from "@/components/studio/studio-panel";
import { FREE_HISTORY_DAYS, PLANS } from "@/lib/plans";

/** In place of a chat the open plan no longer shows. It is still saved. */
export function OlderChat({ team }: { team: boolean }) {
  return (
    <StudioPanel aria-label="Older chat" className="lg:h-full">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <History aria-hidden className="size-8 text-ink-muted" strokeWidth={1.75} />
        <h1 className="font-display text-h2 font-bold">This chat is saved, but hidden.</h1>
        <p className="max-w-sm text-body text-ink-muted">
          Without a paid plan you see chats from the last {FREE_HISTORY_DAYS} days. {team ? PLANS.team.name : PLANS.pro.name} brings the older ones back.
        </p>
        <Link href="/pricing" className={buttonClasses({ variant: "action" })}>
          See plans
        </Link>
      </div>
    </StudioPanel>
  );
}
