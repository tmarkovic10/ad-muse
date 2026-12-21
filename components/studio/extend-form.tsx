"use client";

import { useActionState } from "react";
import { unstable_rethrow } from "next/navigation";
import { RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { initialPromptState, type PromptAction, type PromptFormState } from "./form-state";

const icon = { "aria-hidden": true, strokeWidth: 1.75, className: "size-4" } as const;

type ExtendFormProps = {
  assetId: string;
  /** Why the last try failed, or null. */
  error: string | null;
  action: PromptAction;
};

/** Starts the paid 16:9 version of an ad. Picking the 16:9 chip alone never does. */
export function ExtendForm({ assetId, error, action }: ExtendFormProps) {
  async function extend(previous: PromptFormState, formData: FormData): Promise<PromptFormState> {
    try {
      return await action(previous, formData);
    } catch (failure) {
      unstable_rethrow(failure);
      return { status: "error", message: "That didn't start. Try again." };
    }
  }

  const [state, formAction, pending] = useActionState(extend, initialPromptState);
  const problem = state.status === "error" ? state.message : error;

  return (
    <form action={formAction} className="flex flex-col items-start gap-2">
      <input type="hidden" name="assetId" value={assetId} />
      {problem ? (
        <p role="alert" className="text-xs text-danger">
          {problem}
        </p>
      ) : null}
      <p className="text-xs text-ink-muted">Extends the image with AI · 1 generation, once per ad.</p>
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        loading={pending}
        icon={error ? <RotateCcw {...icon} /> : <Sparkles {...icon} />}
      >
        {error ? "Try again" : "Extend to 16:9"}
      </Button>
    </form>
  );
}
