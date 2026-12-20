"use client";

import { useActionState, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FileDrop } from "@/components/ui/file-drop";
import { Pill } from "@/components/ui/pill";
import { Textarea } from "@/components/ui/textarea";
import {
  initialPromptState,
  PROMPT_LIMIT,
  UPLOAD_HINT,
  UPLOAD_MAX_BYTES,
  UPLOAD_TYPES,
  type PromptAction,
} from "./form-state";
import { PreviewPanel } from "./preview-panel";
import { StudioPanel } from "./studio-panel";

/** The empty state: a product photo, a prompt and Generate. */
export function NewAdForm({ action }: { action: PromptAction }) {
  const [state, formAction, pending] = useActionState(action, initialPromptState);
  const [file, setFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState("");
  const ready = file !== null && prompt.trim().length > 0 && prompt.length <= PROMPT_LIMIT;
  const error = state.status === "error" ? state.message : undefined;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:h-full lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <StudioPanel aria-label="New ad" className="lg:h-full">
        <form action={formAction} className="flex min-h-0 flex-1 flex-col gap-6 lg:overflow-y-auto">
          <Pill variant="credits" className="self-start">AI product ad generator</Pill>

          <div className="flex flex-col gap-2">
            <h1 className="font-display text-h2 font-bold md:text-h1">Start a new ad.</h1>
            <p className="text-body text-ink-muted">Add a product photo, describe the ad, then pick your favorite version.</p>
          </div>

          <FileDrop
            label="Product photo"
            accept={UPLOAD_TYPES}
            maxBytes={UPLOAD_MAX_BYTES}
            hint={UPLOAD_HINT}
            onFileChange={setFile}
            disabled={pending}
          />

          <Textarea
            name="prompt"
            label="Describe the ad"
            placeholder="Describe the ad you want. Mood, light, setting, headline…"
            limit={PROMPT_LIMIT}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            disabled={pending}
            rows={5}
          />

          <div className="flex flex-col items-start gap-2">
            <Button
              type="submit"
              name="mode"
              value="generate"
              variant="action"
              icon={<Sparkles aria-hidden strokeWidth={1.75} className="size-4.5" />}
              loading={pending}
              disabled={!ready}
            >
              Generate
            </Button>
            {error ? (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : (
              <p className="text-xs text-ink-muted">{ready ? "Ready when you are." : "Add a photo and a prompt to start."}</p>
            )}
          </div>
        </form>
      </StudioPanel>

      <PreviewPanel generation={null} selected={null} ratio="4:5" resizeOpen={false} className="max-md:hidden" />
    </div>
  );
}
