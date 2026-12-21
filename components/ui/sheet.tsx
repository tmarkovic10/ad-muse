"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cx } from "./cx";
import { IconButton } from "./icon-button";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The heading at the top of the sheet, also its accessible name. */
  title: string;
  children: ReactNode;
  className?: string;
};

/**
 * A panel that slides in from the left, on a native modal <dialog>:
 * focus moves in and back, Esc closes it, and the page behind is inert.
 * Menus and windows opened inside it may be wider than it, so it doesn't clip and has no translate once open.
 */
export function Sheet({ open, onOpenChange, title, children, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={() => onOpenChange(false)}
      // A click on the dialog itself (not its content) is a click on the backdrop.
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
      className={cx(
        "fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[85vw] max-w-90 overflow-visible bg-cream p-0 text-ink",
        "-translate-x-full transition-[translate,display,overlay] transition-discrete duration-200 open:translate-none starting:open:-translate-x-full",
        "backdrop:bg-ink/40",
        className,
      )}
    >
      <div className="flex h-full flex-col gap-4 overflow-y-auto border-r border-line p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-sm uppercase tracking-label">{title}</h2>
          <IconButton label="Close" variant="plain" icon={<X strokeWidth={1.75} />} onClick={() => onOpenChange(false)} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
