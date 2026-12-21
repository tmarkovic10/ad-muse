"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cx } from "./cx";
import { Button } from "./button";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will happen, and any field the form sends. */
  children: ReactNode;
  confirmLabel: string;
  /** The form's action. */
  action: (formData: FormData) => void;
  pending?: boolean;
  /** Blocks only the confirm button. */
  disabled?: boolean;
  error?: string;
};

/**
 * Asks before something that can't be undone, on a native modal <dialog>. Focus starts on its field, or on
 * Cancel when it has none. While it is working, Esc, the backdrop and Cancel don't close it.
 */
export function ConfirmDialog({ open, onOpenChange, title, children, confirmLabel, action, pending = false, disabled = false, error }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // React passes these two up to a sheet around it, which would close as well.
      onCancel={(event) => {
        event.stopPropagation();
        if (pending) event.preventDefault();
      }}
      onClose={(event) => {
        event.stopPropagation();
        onOpenChange(false);
      }}
      onClick={(event) => {
        // It can sit inside a list row or a sheet, which mustn't see its clicks.
        event.stopPropagation();
        // A click on the dialog itself (not its content) is a click on the backdrop.
        if (event.target === event.currentTarget && !pending) onOpenChange(false);
      }}
      className={cx(
        "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto rounded-xl border border-ink bg-cream p-0 text-left text-ink",
        "opacity-0 transition-[opacity,display,overlay] transition-discrete duration-150 open:opacity-100 starting:open:opacity-0",
        "backdrop:bg-ink/40",
      )}
    >
      <form action={action} className="flex flex-col gap-5 p-6 md:p-8">
        <h2 id={titleId} className="font-display text-h2 font-bold">
          {title}
        </h2>
        {children}
        {error && !pending ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={pending} disabled={disabled}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
