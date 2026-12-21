"use client";

import { useClerk } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";

/** Clerk sells Team only to an open team, so this makes one first and comes back with it open. */
export function CreateTeamButton({ noteId }: { noteId: string }) {
  const clerk = useClerk();
  return (
    <Button
      variant="secondary"
      size="lg"
      className="w-full"
      aria-describedby={noteId}
      onClick={() => clerk.openCreateOrganization({ afterCreateOrganizationUrl: "/pricing" })}
    >
      Create a team
    </Button>
  );
}
