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

const icon = { "aria-hidden": true, strokeWidth: 1.75, className: "size-4" } as const;

/** The prompt box under a chat and its action pills. */
export function Composer({ chatId, action, mode, onModeChange, onResize, ref }: ComposerProps) {
  const [state, formAction, pending] = useActionState(action, initialPromptState);
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);
  const promptError = state.status === "error" && state.field === "prompt" ? state.message : undefined;
  const formError = state.status === "error" && state.field !== "prompt" ? state.message : undefined;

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
        error={promptError}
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
      {formError ? (
        <p role="alert" className="-mt-1 px-5 text-xs text-danger">
          {formError}
        </p>
      ) : null}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 md:flex-wrap">
        <Button type="submit" name="mode" value="generate" variant="action" size="sm" icon={<Sparkles {...icon} />} loading={pending}>
          Generate
        </Button>
        <Button
          variant={mode === "edit" ? "ghost" : "secondary"}
          size="sm"
          aria-pressed={mode === "edit"}
          icon={<Pencil {...icon} />}
          onClick={() => {
            onModeChange(mode === "edit" ? "generate" : "edit");
            inputRef.current?.focus();
          }}
        >
          Edit
        </Button>
        <Button variant="secondary" size="sm" icon={<Crop {...icon} />} onClick={onResize}>
          Resize
        </Button>
        <Link href="/" className={buttonClasses({ variant: "secondary", size: "sm" })}>
          <Plus {...icon} />
          New chat
        </Link>
      </div>
    </form>
  );
}
