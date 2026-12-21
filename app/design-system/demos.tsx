"use client";

import { useActionState, useState } from "react";
import { Heart, PanelLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet } from "@/components/ui/sheet";

/** The favorite toggle, so the pressed state can be tried on the page. */
export function FavoriteDemo({ initial = false }: { initial?: boolean }) {
  const [pressed, setPressed] = useState(initial);
  return (
    <IconButton
      label="Favorite"
      icon={<Heart strokeWidth={1.75} />}
      pressed={pressed}
      onClick={() => setPressed((p) => !p)}
    />
  );
}

/** Opens a Sheet, so the drawer can be tried on the page. */
export function SheetDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" icon={<PanelLeft strokeWidth={1.75} className="size-4" />} onClick={() => setOpen(true)}>
        Open sheet
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title="Chats">
        <p className="text-sm text-ink-muted">Esc, the backdrop or Close shuts it. Focus returns to the button.</p>
      </Sheet>
    </>
  );
}

/** Opens a ConfirmDialog. Its Delete button does nothing, or waits, or shows an error. */
export function ConfirmDemo({ result }: { result?: "slow" | "error" }) {
  const [open, setOpen] = useState(false);
  const [error, submit, pending] = useActionState(async () => {
    if (result === "slow") await new Promise((done) => setTimeout(done, 3000));
    if (result === "error") return "Couldn't delete it. Try again.";
    setOpen(false);
    return undefined;
  }, undefined);
  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
        Delete
      </Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Delete this?" confirmLabel="Delete" action={submit} pending={pending} error={error}>
        <p>Nothing is deleted here. Cancel has the focus, and Esc or the backdrop closes it.</p>
      </ConfirmDialog>
    </>
  );
}
