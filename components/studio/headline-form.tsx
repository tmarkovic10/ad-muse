"use client";

import { useActionState, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HEADLINE_LIMIT } from "@/lib/actions/headline";
import { initialPromptState, type PromptAction, type PromptFormState } from "./form-state";

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

type HeadlineFormProps = {
  assetId: string;
  /** The saved headline. */
  headline: string | null;
  /** Saves it, or removes it when the text is empty. */
  action: PromptAction;
};

/** The text drawn under the selected ad's photo. Give it the ad's id as its key, so another ad starts with its own text. */
export function HeadlineForm({ assetId, headline, action }: HeadlineFormProps) {
  const [text, setText] = useState(headline ?? "");
  const changed = oneLine(text) !== (headline ?? "");

  async function save(previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
    try {
      return await action(previous, formData);
    } catch (error) {
      unstable_rethrow(error);
      return { status: "error", message: "That didn't save. Try again." };
    }
  }

  const [state, formAction, pending] = useActionState(save, initialPromptState);

  return (
    <form action={formAction} className="flex min-w-0 flex-col gap-2 xl:pr-5">
      <input type="hidden" name="assetId" value={assetId} />
      <div className="flex items-baseline justify-between font-mono text-xs uppercase tracking-label text-ink-muted">
        <h2>Headline</h2>
        <span>
          {text.length}/{HEADLINE_LIMIT}
        </span>
      </div>
      <div className="flex items-start gap-2">
        <Input
          name="headline"
          label="Headline under the photo"
          placeholder="Add a headline…"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={HEADLINE_LIMIT}
          autoComplete="off"
          error={state.status === "error" && !pending ? state.message : undefined}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary" loading={pending} disabled={!changed}>
          Save
        </Button>
      </div>
    </form>
  );
}
