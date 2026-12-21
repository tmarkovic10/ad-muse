"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";

export default function ProfileError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 p-6 py-24 text-center">
      <TriangleAlert aria-hidden className="size-8 text-danger" strokeWidth={1.75} />
      <h1 className="font-display text-h2 font-bold">Couldn&apos;t load your profile.</h1>
      <p className="max-w-sm text-ink-muted">Something went wrong on our side. Your account is fine. Try again.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button icon={<RotateCcw aria-hidden strokeWidth={1.75} className="size-4.5" />} onClick={() => retry()}>
          Try again
        </Button>
        <Link href="/" className={buttonClasses({ variant: "secondary" })}>
          Studio
        </Link>
      </div>
    </main>
  );
}
