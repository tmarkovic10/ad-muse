"use client";

import { useActionState, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { cx } from "@/components/ui/cx";
import { FileDrop } from "@/components/ui/file-drop";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/ui/pill";
import {
  initialPromptState,
  PROMPT_LIMIT,
  UPLOAD_HINT,
  UPLOAD_MAX_BYTES,
  UPLOAD_TYPES,
  type CreateUploadAction,
  type PromptAction,
} from "./form-state";
import { MIN_VARIATIONS } from "@/lib/plans";
import type { Usage } from "@/lib/data/types";
import { PreviewPanel } from "./preview-panel";
import { StudioPanel } from "./studio-panel";
import { UsageNotice } from "./usage-notice";
import { usePhotoUpload } from "./use-photo-upload";

/** Starting points under "Try". Picking one fills the prompt. */
const SUGGESTIONS = [
  {
    label: "Perfume on water",
    prompt: "Luxury perfume bottle resting on still water, soft morning light, white flowers, calm and minimal.",
  },
  {
    label: "Sneaker on concrete",
    prompt: "Sneaker on raw concrete, hard side light, long shadows, bold and urban.",
  },
  {
    label: "Coffee at sunrise",
    prompt: "Coffee cup on a wooden table at sunrise, warm haze, cozy and quiet.",
  },
];

const ALL_CONCEPTS = [2, 3, 4];

type NewAdFormProps = {
  action: PromptAction;
  /** Asks the server for a signed, private address for one photo. */
  createUpload: CreateUploadAction;
  /** The open workspace's plan and what is left. The server checks both again. */
  usage: Usage;
  /** The account or team this page was drawn for. The server compares it with the open one. */
  workspaceId: string;
};

/** The empty state: a product photo, a prompt, how many concepts, then Generate. */
export function NewAdForm({ action, createUpload, usage, workspaceId }: NewAdFormProps) {
  const [state, formAction, pending] = useActionState(action, initialPromptState);
  const photo = usePhotoUpload(createUpload, workspaceId);
  const [prompt, setPrompt] = useState("");
  const maxConcepts = usage.maxVariations;
  const [concepts, setConcepts] = useState(MIN_VARIATIONS);
  const enough = usage.left >= concepts;
  const over = prompt.length > PROMPT_LIMIT;
  const ready = photo.status === "done" && prompt.trim().length > 0 && !over && enough;
  const error = state.status === "error" ? state.message : undefined;
  const hint =
    photo.status === "uploading"
      ? "Uploading your photo…"
      : photo.status === "done"
        ? `Makes ${concepts} ads and uses ${concepts} generations. About 30 seconds.`
        : "Add a photo to start.";
  const range = maxConcepts > MIN_VARIATIONS ? `${MIN_VARIATIONS} to ${maxConcepts}` : `${MIN_VARIATIONS}`;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:h-full lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <StudioPanel aria-label="New ad" className="max-lg:min-h-[80dvh] lg:h-full">
        <form action={formAction} className="flex min-h-0 flex-1 flex-col gap-6 lg:overflow-y-auto">
          <Pill variant="credits" className="self-start">
            AI product ad generator
          </Pill>

          <div className="flex flex-col gap-2">
            <h1 className="font-display text-h2 font-bold md:text-h1">What are we making today?</h1>
            <p className="text-body text-ink-muted">Add a product photo, describe the ad, and get {range} concepts.</p>
          </div>

          <FileDrop
            label="Product photo"
            accept={UPLOAD_TYPES}
            maxBytes={UPLOAD_MAX_BYTES}
            hint={UPLOAD_HINT}
            onFileChange={photo.pick}
            status={photo.status === "empty" ? undefined : photo.status}
            error={photo.error}
            onRetry={photo.retry}
            disabled={pending}
          />

          <div className="flex flex-col gap-2.5">
            <h2 className="font-mono text-xs uppercase tracking-label text-ink-muted">Try</h2>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <Button
                  key={suggestion.label}
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => setPrompt(suggestion.prompt)}
                >
                  {suggestion.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Pushed to the bottom of the panel, like a chat input. */}
          <div className="mt-auto flex flex-col gap-4 pt-4">
            <div className="flex flex-col gap-1.5">
              <Input
                name="prompt"
                label="Describe the ad"
                placeholder="Describe the ad you want…"
                shape="pill"
                autoComplete="off"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                disabled={pending}
                aria-describedby="new-ad-status"
                trailing={
                  <IconButton
                    type="submit"
                    name="mode"
                    value="generate"
                    label="Generate"
                    variant="plain"
                    icon={<Send strokeWidth={1.75} />}
                    disabled={!ready || pending}
                  />
                }
              />
              <div className="flex items-baseline justify-between gap-3 px-3 font-mono text-xs">
                <p
                  id="new-ad-status"
                  role={error ? "alert" : undefined}
                  className={error ? "text-danger" : "text-ink-muted"}
                >
                  {error ?? hint}
                </p>
                <span aria-live="polite" className={cx("shrink-0", over ? "text-danger" : "text-ink-muted")}>
                  {prompt.length} / {PROMPT_LIMIT}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <span aria-hidden className="font-mono text-xs uppercase tracking-label">
                Concepts
              </span>
              <ChipGroup
                label="Concepts"
                options={ALL_CONCEPTS.map((n) => ({ value: String(n), label: String(n), disabled: n > maxConcepts }))}
                value={String(concepts)}
                onValueChange={(value) => setConcepts(Number(value))}
                className="[&_button]:min-w-12"
              />
              <input type="hidden" name="concepts" value={concepts} />
              {photo.draft ? (
                <>
                  <input type="hidden" name="workspaceId" value={workspaceId} />
                  <input type="hidden" name="uploadId" value={photo.draft.uploadId} />
                  <input type="hidden" name="idempotencyKey" value={photo.draft.idempotencyKey} />
                </>
              ) : null}
            </div>

            <UsageNotice usage={usage} cost={concepts} />

            <Button
              type="submit"
              name="mode"
              value="generate"
              variant="action"
              icon={<Sparkles aria-hidden strokeWidth={1.75} className="size-4.5" />}
              loading={pending}
              disabled={!ready}
              className="self-start"
            >
              Generate {concepts} concepts
            </Button>
          </div>
        </form>
      </StudioPanel>

      <PreviewPanel generation={null} selected={null} ratio="4:5" resizeOpen={false} className="max-md:hidden" />
    </div>
  );
}
