"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Crop, Eraser, Image as ImageIcon, Pencil, Plus, Send, Sparkles } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { ChipGroup } from "@/components/ui/chip-group";
import type { Usage } from "@/lib/data/types";
import { MIN_VARIATIONS } from "@/lib/plans";
import { UsageNotice } from "./usage-notice";
import { initialPromptState, PROMPT_LIMIT, type PromptAction, type PromptFormState, type PromptMode } from "./form-state";

export type ComposerHandle = { focus: () => void };

type ComposerProps = {
  chatId: string;
  action: PromptAction;
  mode: PromptMode;
  onModeChange: (mode: PromptMode) => void;
  /** The ad an edit starts from. Null turns Edit, Background and Remove off. */
  target: { assetId: string; name: string } | null;
  onResize: () => void;
  /** The open workspace's plan and what is left. The server checks both again. */
  usage: Usage;
  ref?: Ref<ComposerHandle>;
};

const icon = { "aria-hidden": true, strokeWidth: 1.75, className: "size-4" } as const;

const FIELDS: Record<PromptMode, { label: string; placeholder: string }> = {
  generate: { label: "Describe your next ad", placeholder: "Describe your next ad…" },
  edit: { label: "Describe your edit", placeholder: "Describe your edit…" },
  background: {
    label: "Describe the new background, or leave it empty",
    placeholder: "New scene, or leave it empty…",
  },
  remove: { label: "What should go?", placeholder: "What should go? For example, the cup…" },
};

const EDITS = [
  { mode: "edit", name: "Edit", Icon: Pencil },
  { mode: "background", name: "Background", Icon: ImageIcon },
  { mode: "remove", name: "Remove", Icon: Eraser },
] as const;

/** The prompt box under a chat and its action pills. */
export function Composer({ chatId, action, mode, onModeChange, target, onResize, usage, ref }: ComposerProps) {
  const [prompt, setPrompt] = useState("");
  const [concepts, setConcepts] = useState(MIN_VARIATIONS);
  const cost = mode === "generate" ? concepts : 1;
  const enough = usage.left >= cost;
  // One key per draft, so sending the same draft twice saves it once. Another text, mode, ad or number of ads is a new draft.
  const draft = useRef<{ content: string; key: string } | null>(null);

  async function send(previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
    const content = JSON.stringify(["mode", "prompt", "sourceAssetId", "concepts"].map((name) => formData.get(name)));
    if (draft.current?.content !== content) draft.current = { content, key: crypto.randomUUID() };
    formData.set("idempotencyKey", draft.current.key);
    try {
      const result = await action(previous, formData);
      if (result.status === "sent") {
        draft.current = null;
        setPrompt("");
        // An edit mode stays on, to keep refining. New ads start over.
        if (formData.get("mode") === "generate") onModeChange("generate");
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
      <input type="hidden" name="concepts" value={concepts} />
      {target ? <input type="hidden" name="sourceAssetId" value={target.assetId} /> : null}
      {target && mode !== "generate" ? (
        <p aria-live="polite" className="-mb-1 px-5 font-mono text-xs uppercase tracking-label text-ink-muted">
          Editing {target.name}
        </p>
      ) : null}
      <Input
        ref={inputRef}
        name="prompt"
        label={FIELDS[mode].label}
        placeholder={FIELDS[mode].placeholder}
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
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
            disabled={pending || !enough}
          />
        }
      />
      {formError ? (
        <p role="alert" className="-mt-1 px-5 text-xs text-danger">
          {formError}
        </p>
      ) : null}
      <UsageNotice usage={usage} cost={cost} />
      {mode === "generate" && usage.maxVariations > MIN_VARIATIONS ? (
        <div className="flex items-center gap-3 px-1">
          <span aria-hidden className="font-mono text-xs uppercase tracking-label text-ink-muted">
            Ads
          </span>
          <ChipGroup
            label="Ads per prompt"
            options={[2, 3, 4].map((n) => ({ value: String(n), label: String(n), disabled: n > usage.maxVariations }))}
            value={String(concepts)}
            onValueChange={(value) => setConcepts(Number(value))}
            className="[&_button]:min-w-12"
          />
        </div>
      ) : null}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 md:flex-wrap">
        <Button type="submit" name="mode" value="generate" variant="action" size="sm" icon={<Sparkles {...icon} />} loading={pending} disabled={usage.left < concepts}>
          Generate
        </Button>
        {EDITS.map(({ mode: edit, name, Icon }) => (
          <Button
            key={edit}
            variant={mode === edit ? "ghost" : "secondary"}
            size="sm"
            aria-pressed={mode === edit}
            disabled={!target}
            icon={<Icon {...icon} />}
            onClick={() => {
              onModeChange(mode === edit ? "generate" : edit);
              inputRef.current?.focus();
            }}
          >
            {name}
          </Button>
        ))}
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
