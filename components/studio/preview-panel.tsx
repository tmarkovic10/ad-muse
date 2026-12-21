"use client";

import { Crop, Download, Pencil } from "lucide-react";
import type { Ad, AspectRatio, Generation } from "@/lib/data/types";
import { Barcode } from "@/components/ui/barcode";
import { Button, buttonClasses } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { cx } from "@/components/ui/cx";
import { ImageTile } from "@/components/ui/image-tile";
import { Logo } from "@/components/ui/logo";
import { AdTile } from "./ad-tile";
import { ExtendForm } from "./extend-form";
import type { PromptAction } from "./form-state";
import { HeadlineForm } from "./headline-form";

import { StudioPanel } from "./studio-panel";
import { VersionRow } from "./version-row";

const ratioBox: Record<AspectRatio, string> = {
  "1:1": "aspect-square",
  "4:5": "aspect-[4/5]",
  "16:9": "aspect-video",
};

const RATIOS = [
  { value: "1:1", label: "1:1" },
  { value: "4:5", label: "4:5" },
  { value: "16:9", label: "16:9" },
];

type PreviewPanelProps = {
  /** The generation whose ads are shown. Null shows the empty state: logo and a short note, no buttons. */
  generation: Generation | null;
  /** The finished ad or version to show. */
  selected: Ad | null;
  /** The selected ad's original and all its edits. The row shows once there is an edit. */
  versions?: Ad[];
  onSelect?: (assetId: string) => void;
  ratio: AspectRatio;
  onRatioChange?: (ratio: AspectRatio) => void;
  resizeOpen: boolean;
  onResizeOpenChange?: (open: boolean) => void;
  onEdit?: () => void;
  /** Saves the headline drawn on the ad. */
  setHeadline?: PromptAction;
  /** Starts the ad's paid 16:9 version. */
  extendAd?: PromptAction;
  className?: string;
};

const icon = { "aria-hidden": true, strokeWidth: 1.75, className: "size-4.5" } as const;

/** The selected ad large, its siblings, its headline, and Edit, Resize and Download. */
export function PreviewPanel({
  generation,
  selected,
  versions = [],
  onSelect,
  ratio,
  onRatioChange,
  resizeOpen,
  onResizeOpenChange,
  onEdit,
  setHeadline,
  extendAd,
  className,
}: PreviewPanelProps) {
  const asset = selected?.asset ?? null;
  const pictures = selected?.pictures ?? null;
  const ready = asset !== null && pictures !== null;
  // What the preview shows and Download saves. Null only for a 16:9 that isn't made yet.
  const picture = pictures?.[ratio] ?? null;
  const extending = ready && !picture && (selected?.fill?.status === "queued" || selected?.fill?.status === "running");
  const canExtend = ready && !picture && !extending;

  if (!generation) {
    return (
      <StudioPanel aria-label="Preview" className={cx("lg:h-full", className)}>
        <div className="flex min-h-96 flex-1 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line-soft bg-sand px-8 text-center">
          <Logo showWordmark={false} className="mb-1 [&_svg]:h-6 [&_svg]:w-12" />
          <h2 className="font-display text-xl font-semibold">Your ad shows up here.</h2>
          <p className="max-w-56 text-sm text-ink-muted">Pick a concept to resize and download it.</p>
        </div>
      </StudioPanel>
    );
  }

  let stage;
  if (ready && picture) {
    stage = (
      <div className={cx("w-full overflow-hidden rounded-lg transition-[aspect-ratio] duration-300", ratioBox[ratio])}>
        <ImageTile src={picture.previewUrl} alt={asset.alt} sizes="(min-width: 1024px) 480px, 100vw" className="size-full" />
      </div>
    );
  } else if (extending) {
    stage = <AdTile status={selected?.fill?.status ?? "running"} size="large" className={cx("w-full", ratioBox["16:9"])} />;
  } else if (ready) {
    // Not extended yet: the whole ad, with the space the fill would draw on both sides.
    stage = (
      <div className={cx("flex w-full justify-center overflow-hidden rounded-lg border border-dashed border-line bg-sand", ratioBox["16:9"])}>
        <ImageTile src={pictures["4:5"]?.previewUrl ?? asset.url} alt={asset.alt} sizes="240px" className="aspect-[4/5] h-full rounded-none" />
      </div>
    );
  } else {
    stage = <AdTile status={generation.status} size="large" className={cx("w-full", ratioBox["4:5"])} />;
  }

  return (
    <StudioPanel aria-label="Preview" className={cx("lg:h-full", className)}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:-mr-3 lg:overflow-y-auto lg:pr-3">
        <div className="relative xl:pr-5">
          {stage}
          <Barcode orientation="vertical" className="absolute right-0 top-6 hidden xl:flex xl:h-48 xl:w-3" />
        </div>

        {generation.status !== "failed" ? (
          <ul
            aria-label="Variations"
            className={cx("grid gap-3 xl:pr-5", generation.ads.length > 3 ? "grid-cols-4" : "grid-cols-3")}
          >
            {generation.ads.map(({ status, asset: ad }, i) => (
              <li key={i} className="min-w-0">
                <AdTile
                  status={status}
                  asset={ad ?? undefined}
                  selected={ad !== null && ad.id === asset?.id}
                  onSelect={ad && onSelect ? () => onSelect(ad.id) : undefined}
                  className="aspect-[6/5] w-full"
                  sizes="(min-width: 1024px) 140px, 30vw"
                />
              </li>
            ))}
          </ul>
        ) : null}

        {versions.length > 1 ? (
          <VersionRow versions={versions} selectedAssetId={asset?.id} onSelect={onSelect} />
        ) : null}

        {ready && setHeadline ? (
          <HeadlineForm key={asset.id} assetId={asset.id} headline={selected?.headline ?? null} action={setHeadline} />
        ) : null}

        {(resizeOpen || canExtend) && ready ? (
          <div id="resize-options" className="flex flex-col gap-2">
            <ChipGroup
              label="Aspect ratio"
              options={RATIOS}
              value={ratio}
              onValueChange={(value) => onRatioChange?.(value as AspectRatio)}
            />
            {canExtend && extendAd ? (
              <ExtendForm key={asset.id} assetId={asset.id} error={selected?.fill?.error ?? null} action={extendAd} />
            ) : (
              <p className="text-xs text-ink-muted">
                {extending
                  ? "Extending your ad to 16:9. You can keep working."
                  : ratio === "16:9"
                    ? "Extended once and saved. Download keeps this shape."
                    : "Crops are free. Download keeps this shape."}
              </p>
            )}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<Pencil {...icon} />} disabled={!ready} onClick={onEdit}>
          Edit
        </Button>
        <Button
          variant="secondary"
          icon={<Crop {...icon} />}
          disabled={!ready}
          aria-expanded={resizeOpen}
          aria-controls="resize-options"
          onClick={() => onResizeOpenChange?.(!resizeOpen)}
        >
          Resize
        </Button>
        {picture ? (
          // Cloudinary answers with the file and its name, so the page stays open.
          <a
            href={picture.downloadUrl}
            download
            className={buttonClasses({ variant: "action", className: "max-sm:flex-1" })}
          >
            <Download {...icon} />
            Download
          </a>
        ) : (
          <Button variant="action" icon={<Download {...icon} />} disabled>
            Download
          </Button>
        )}
        </div>
      </div>
    </StudioPanel>
  );
}
