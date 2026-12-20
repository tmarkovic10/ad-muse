"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { StudioPanel } from "@/components/studio/studio-panel";

export default function ChatError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StudioPanel aria-label="Error" className="lg:h-full">
      <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <TriangleAlert aria-hidden className="size-8 text-danger" strokeWidth={1.75} />
        <h1 className="font-display text-h2 font-bold">Couldn&apos;t load this chat.</h1>
        <p className="max-w-sm text-body text-ink-muted">Something went wrong on our side. Try again, or start a new chat.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="primary" icon={<RotateCcw aria-hidden strokeWidth={1.75} className="size-4.5" />} onClick={() => retry()}>
            Try again
          </Button>
          <Link href="/" className={buttonClasses({ variant: "secondary" })}>
            New chat
          </Link>
        </div>
      </div>
    </StudioPanel>
  );
}
