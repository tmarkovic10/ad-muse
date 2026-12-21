"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Ellipsis, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cx, focusRing } from "@/components/ui/cx";
import { IconButton } from "@/components/ui/icon-button";
import type { DeleteChatAction } from "./form-state";

type ChatMenuProps = {
  chatId: string;
  title: string;
  /** This chat is the page that is open, so deleting it leaves the page. */
  active: boolean;
  team: boolean;
  /** An earlier delete didn't finish, so offer only to try again. */
  deleting: boolean;
  action: DeleteChatAction;
};

const WIDTH = 176;

/** The "…" of one chat, with Delete chat, and the question before it. */
export function ChatMenu({ chatId, title, active, team, deleting, action }: ChatMenuProps) {
  const menuId = useId();
  const menu = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState(false);
  const [state, submit, pending] = useActionState(action, { status: "idle" });

  /** The menu opens above everything, so the scrolling list can't cut it. It is placed under its button. */
  function toggle(button: HTMLElement) {
    const popup = menu.current;
    if (!popup) return;
    const box = button.getBoundingClientRect();
    popup.style.top = `${Math.min(box.bottom + 4, window.innerHeight - 64)}px`;
    popup.style.left = `${Math.max(8, box.right - WIDTH)}px`;
    popup.togglePopover();
  }

  return (
    <div className="relative">
      {deleting ? (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className={cx("rounded-sm text-sm font-medium underline underline-offset-4", focusRing)}
        >
          Try again
          <span className="sr-only"> to delete {title}</span>
        </button>
      ) : (
        <>
          <IconButton
            label={`Options for ${title}`}
            aria-haspopup="true"
            aria-controls={menuId}
            variant="plain"
            icon={<Ellipsis strokeWidth={1.75} />}
            // Pressing the button with the menu open would close it and open it again.
            onPointerDown={(event) => {
              if (menu.current?.matches(":popover-open")) event.currentTarget.dataset.open = "";
            }}
            onClick={(event) => {
              const wasOpen = "open" in event.currentTarget.dataset;
              delete event.currentTarget.dataset.open;
              if (!wasOpen) toggle(event.currentTarget);
            }}
            className="-mr-1"
          />
          <div
            ref={menu}
            id={menuId}
            popover="auto"
            style={{ width: WIDTH }}
            className="fixed inset-auto m-0 rounded-md border border-line bg-cream p-1 text-ink"
          >
            <button
              type="button"
              onClick={() => {
                menu.current?.hidePopover();
                setAsking(true);
              }}
              className={cx("flex h-10 w-full items-center gap-3 rounded-sm px-3 text-left text-sm text-danger transition hovered:bg-sand", focusRing)}
            >
              <Trash2 aria-hidden strokeWidth={1.75} className="size-4.5" />
              Delete chat
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Delete this chat?"
        confirmLabel="Delete chat"
        action={submit}
        pending={pending}
        error={state.status === "error" ? state.message : undefined}
      >
        <input type="hidden" name="chatId" value={chatId} />
        {active ? <input type="hidden" name="active" value="1" /> : null}
        <p>
          <span className="font-medium">{title}</span>, its photo and its ads are deleted for good.
          {team ? " Your teammates lose it too." : ""} Generations you used are not given back.
        </p>
      </ConfirmDialog>
    </div>
  );
}
