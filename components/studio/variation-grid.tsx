"use client";

import { useActionState } from "react";
import { RotateCcw } from "lucide-react";
import type { Generation } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { AdTile } from "./ad-tile";
import { initialPromptState, type PromptAction } from "./form-state";

type VariationGridProps = {
  generation: Generation;
  selectedAssetId?: string | null;
  onSelect?: (assetId: string) => void;
  /** Makes a failed ad again, in its place. */
  retry?: PromptAction;
  className?: string;
};

/** A message's ads as a row of tiles, each in its own state, and a Retry under each failed one. */
export function VariationGrid({ generation, selectedAssetId, onSelect, retry, className }: VariationGridProps) {
  const { ads } = generation;
  const reasons = [...new Set(ads.flatMap((ad) => (ad.error ? [ad.error] : [])))];

  return (
    <div className={cx("flex flex-col gap-3", className)}>
      <ul
        aria-label={`${ads.length} ${ads.length === 1 ? "ad" : "ads"}`}
        className={cx("grid gap-2 md:gap-3", ads.length > 3 ? "grid-cols-4" : "grid-cols-3")}
      >
        {ads.map(({ id, status, asset }, index) => (
          <li key={index} className="flex min-w-0 flex-col gap-2">
            <AdTile
              status={status}
              asset={asset ?? undefined}
              selected={asset ? asset.id === selectedAssetId : false}
              onSelect={asset && onSelect ? () => onSelect(asset.id) : undefined}
              className="aspect-square w-full"
              sizes="(min-width: 1024px) 160px, 30vw"
            />
            {status === "failed" && retry ? <RetryButton key={id} adId={id} number={index + 1} action={retry} narrow={ads.length > 3} /> : null}
          </li>
        ))}
      </ul>
      {reasons.map((reason) => (
        <p key={reason} className="text-sm text-ink-muted">
          {reason}
        </p>
      ))}
    </div>
  );
}

/** narrow fits it under one of four tiles. */
function RetryButton({ adId, number, action, narrow }: { adId: string; number: number; action: PromptAction; narrow: boolean }) {
  const [state, formAction, pending] = useActionState(action, initialPromptState);
  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="adId" value={adId} />
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        loading={pending}
        aria-label={`Retry ad ${number}`}
        icon={<RotateCcw aria-hidden strokeWidth={1.75} className="size-4" />}
        className={cx("self-start max-md:w-full max-md:px-0", narrow && "md:w-full md:px-0")}
      >
        Retry
      </Button>
      {state.status === "error" ? (
        <p role="alert" className="text-xs text-danger">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
