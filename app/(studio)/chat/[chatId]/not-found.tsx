import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { StudioPanel } from "@/components/studio/studio-panel";

export default function ChatNotFound() {
  return (
    <StudioPanel aria-label="Chat not found" className="lg:h-full">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <SearchX aria-hidden className="size-8 text-ink-muted" strokeWidth={1.75} />
        <h1 className="font-display text-h2 font-bold">This chat isn&apos;t here.</h1>
        <p className="max-w-sm text-body text-ink-muted">It may belong to another account or team, or the link is wrong. Switch from the account menu to check.</p>
        <Link href="/" className={buttonClasses({ variant: "action" })}>
          New chat
        </Link>
      </div>
    </StudioPanel>
  );
}
