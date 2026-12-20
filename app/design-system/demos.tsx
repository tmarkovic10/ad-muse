"use client";

import { useState } from "react";
import { Heart, PanelLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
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
