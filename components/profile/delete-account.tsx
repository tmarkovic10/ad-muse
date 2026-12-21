"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { DELETE_WORDS, type DeleteAccountAction } from "./delete-state";

type DeleteAccountProps = {
  /** An earlier delete didn't finish. */
  leaving: boolean;
  /** What will happen, one line each, worked out for this person. */
  effects: string[];
  action: DeleteAccountAction;
};

/** The button and its dialog. When the account is gone it signs this browser out. */
export function DeleteAccount({ leaving, effects, action }: DeleteAccountProps) {
  const clerk = useClerk();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [words, setWords] = useState("");
  const [state, submit, pending] = useActionState(action, { status: "idle" });
  const done = state.status === "done";

  useEffect(() => {
    if (!done) return;
    // Clerk's session is already gone, so its own sign out may have nothing left to end.
    clerk.signOut({ redirectUrl: "/sign-up" }).catch(() => router.push("/sign-up"));
  }, [done, clerk, router]);

  return (
    <>
      <Button variant="danger" onClick={() => setAsking(true)}>
        {leaving ? "Try again" : "Delete account"}
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={leaving ? "Finish deleting your account?" : "Delete your account?"}
        confirmLabel="Delete account"
        action={submit}
        pending={pending || done}
        disabled={words.trim().toLowerCase() !== DELETE_WORDS}
        error={state.status === "error" ? state.message : undefined}
      >
        <ul className="flex list-disc flex-col gap-2 pl-5">
          {effects.map((effect) => (
            <li key={effect} className="wrap-anywhere">
              {effect}
            </li>
          ))}
        </ul>
        <p>This can&apos;t be undone. It can take a minute, so keep this page open.</p>
        <div className="flex flex-col gap-2">
          <p id="delete-words" className="text-sm">
            Type <span className="font-medium">{DELETE_WORDS}</span> to confirm.
          </p>
          <Input
            label={`Type ${DELETE_WORDS} to confirm`}
            name="words"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={words}
            readOnly={pending || done}
            onChange={(event) => setWords(event.target.value)}
          />
        </div>
      </ConfirmDialog>
    </>
  );
}
