"use client";

import { Crop, Download, Pencil } from "lucide-react";
import type { Asset, Generation } from "@/lib/data/types";
import { Barcode } from "@/components/ui/barcode";
import { Button, buttonClasses } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { cx } from "@/components/ui/cx";
import { ImageTile } from "@/components/ui/image-tile";
import { Logo } from "@/components/ui/logo";
import { AdTile } from "./ad-tile";
import type { AspectRatio } from "./form-state";
import { StudioPanel } from "./studio-panel";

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
  selected: Asset | null;
  onSelect?: (assetId: string) => void;
  ratio: AspectRatio;
  onRatioChange?: (ratio: AspectRatio) => void;
  resizeOpen: boolean;
  onResizeOpenChange?: (open: boolean) => void;
  onEdit?: () => void;
  className?: string;
};

const icon = { "aria-hidden": true, strokeWidth: 1.75, className: "size-4.5" } as const;

/** How many tiles a generation shows: its images once done, otherwise one per variation asked for. */
function thumbCount(generation: Generation) {
  return generation.status === "succeeded" ? generation.assets.length : generation.variations;
}

/** The selected ad large, its siblings, and Edit, Resize and Download. */
export function PreviewPanel({
  generation,
  selected,
  onSelect,
  ratio,
  onRatioChange,
  resizeOpen,
  onResizeOpenChange,
  onEdit,
  className,
}: PreviewPanelProps) {
  const done = generation?.status === "succeeded";
  const ready = done && selected !== null;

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

  const stage = ready ? (
    <div className={cx("w-full overflow-hidden rounded-lg transition-[aspect-ratio] duration-300", ratioBox[ratio])}>
      <ImageTile src={selected.url} alt={selected.alt} sizes="(min-width: 1024px) 480px, 100vw" className="size-full" />
    </div>
  ) : (
    <AdTile status={generation.status} size="large" className={cx("w-full", ratioBox["4:5"])} />
  );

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
            className={cx("grid gap-3 xl:pr-5", thumbCount(generation) > 3 ? "grid-cols-4" : "grid-cols-3")}
          >
            {Array.from({ length: thumbCount(generation) }, (_, i) => {
              const asset = done ? generation.assets[i] : undefined;
              return (
                <li key={asset?.id ?? i} className="min-w-0">
                  <AdTile
                    status={generation.status}
                    asset={asset}
                    selected={asset?.id === selected?.id}
                    onSelect={asset && onSelect ? () => onSelect(asset.id) : undefined}
                    className="aspect-[6/5] w-full"
                    sizes="(min-width: 1024px) 140px, 30vw"
                  />
                </li>
              );
            })}
          </ul>
        ) : null}

        {resizeOpen && ready ? (
          <div id="resize-options" className="flex flex-col gap-2">
            <ChipGroup
              label="Aspect ratio"
              options={RATIOS}
              value={ratio}
              onValueChange={(value) => onRatioChange?.(value as AspectRatio)}
            />
            <p className="text-xs text-ink-muted">
              {ratio === "16:9"
                ? "16:9 extends the image with AI · 1 generation, once per ad."
                : "Crops are free. Download keeps this shape."}
            </p>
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
        {ready ? (
          <a
            href={selected.url}
            target="_blank"
            rel="noreferrer"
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
