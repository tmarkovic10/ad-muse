"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";

type ClerkWindowProps = {
  /** The page of Clerk's window to open. */
  page?: "/security";
  className?: string;
  label?: string;
  children: ReactNode;
};

/** A button that opens Clerk's account window: name, photo, email, password and connected accounts. */
export function ClerkWindow({ page, className, label, children }: ClerkWindowProps) {
  const clerk = useClerk();
  return (
    <button type="button" aria-label={label} className={className} onClick={() => clerk.openUserProfile(page ? { __experimental_startPath: page } : undefined)}>
      {children}
    </button>
  );
}

/** Reads the page again after something was changed in Clerk's window. Draws nothing. */
export function RefreshOnChange() {
  const { user } = useUser();
  const router = useRouter();
  const seen = useRef<number | null>(null);
  const changed = user?.updatedAt?.getTime() ?? null;
  useEffect(() => {
    if (seen.current !== null && changed !== null && changed !== seen.current) router.refresh();
    if (changed !== null) seen.current = changed;
  }, [changed, router]);
  return null;
}
