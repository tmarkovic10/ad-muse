"use client";

import Link from "next/link";
import { useActionState, useRef, useImperativeHandle, type Ref } from "react";
import { Crop, Pencil, Plus, Send, Sparkles } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { initialPromptState, type PromptAction } from "./form-state";

export type ComposerHandle = { focus: () => void };

type ComposerProps = {
  chatId: string;
  action: PromptAction;
  mode: "generate" | "edit";
  onModeChange: (mode: "generate" | "edit") => void;
  onResize: () => void;
  ref?: Ref<ComposerHandle>;
};

const icon = { "aria-hidden": true, strokeWidth: 1.75, className: "size-4.5" } as const;

/** The prompt box under a chat and its action pills. */
export function Composer({ chatId, action, mode, onModeChange, onResize, ref }: ComposerProps) {
  const [state, formAction, pending] = useActionState(action, initialPromptState);
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);
  const error = state.status === "error" ? state.message : undefined;

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="chatId" value={chatId} />
      <Input
        ref={inputRef}
        name="prompt"
        label={mode === "edit" ? "Describe your edit" : "Describe your next ad"}
        placeholder={mode === "edit" ? "Describe your edit…" : "Describe your next edit…"}
        autoComplete="off"
        shape="pill"
        error={error}
        icon={<IconButton label="Add a photo (coming soon)" variant="plain" icon={<Plus strokeWidth={1.75} />} disabled />}
        trailing={
          <IconButton
            type="submit"
            name="mode"
            value={mode}
            label="Send"
            variant="plain"
            icon={<Send strokeWidth={1.75} />}
            disabled={pending}
          />
        }
      />
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 md:flex-wrap md:gap-3">
        <Button type="submit" name="mode" value="generate" variant="action" icon={<Sparkles {...icon} />} loading={pending}>
          Generate
        </Button>
        <Button
          variant={mode === "edit" ? "ghost" : "secondary"}
          aria-pressed={mode === "edit"}
          icon={<Pencil {...icon} />}
          onClick={() => {
            onModeChange(mode === "edit" ? "generate" : "edit");
            inputRef.current?.focus();
          }}
        >
          Edit
        </Button>
        <Button variant="secondary" icon={<Crop {...icon} />} onClick={onResize}>
          Resize
        </Button>
        <Link href="/" className={buttonClasses({ variant: "secondary" })}>
          <Plus {...icon} />
          New chat
        </Link>
      </div>
    </form>
  );
}
