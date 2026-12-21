"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Crop, Pencil, Plus, Send, Sparkles } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { initialPromptState, PROMPT_LIMIT, type PromptAction, type PromptFormState } from "./form-state";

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
  const [prompt, setPrompt] = useState("");
  // One key per draft, so sending the same draft twice saves it once. Changing the text makes a new draft.
  const draftKey = useRef<string | null>(null);

  async function send(previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
    draftKey.current ??= crypto.randomUUID();
    formData.set("idempotencyKey", draftKey.current);
    try {
      const result = await action(previous, formData);
      if (result.status === "sent") {
        draftKey.current = null;
        setPrompt("");
      }
      return result;
    } catch (error) {
      unstable_rethrow(error);
      return { status: "error", message: "That didn't send. Try again." };
    }
  }

  const [state, formAction, pending] = useActionState(send, initialPromptState);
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
        placeholder={mode === "edit" ? "Describe your edit…" : "Describe your next ad…"}
        value={prompt}
        onChange={(event) => {
          setPrompt(event.target.value);
          draftKey.current = null;
        }}
        maxLength={PROMPT_LIMIT}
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
