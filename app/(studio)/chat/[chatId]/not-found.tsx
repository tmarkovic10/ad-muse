import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { StudioPanel } from "@/components/studio/studio-panel";

export default function ChatNotFound() {
  return (
    <StudioPanel aria-label="Chat not found" className="lg:h-full">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <SearchX aria-hidden className="size-8 text-ink-muted" strokeWidth={1.75} />
        <h1 className="font-display text-h2 font-bold">This chat doesn&apos;t exist.</h1>
        <p className="max-w-sm text-body text-ink-muted">It may have been deleted, or the link is wrong.</p>
        <Link href="/" className={buttonClasses({ variant: "action" })}>
          New chat
        </Link>
      </div>
    </StudioPanel>
  );
}
