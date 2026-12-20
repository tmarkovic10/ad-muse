"use client";

import { Crop, Download, ImageIcon, Pencil } from "lucide-react";
import type { Asset, Generation } from "@/lib/data/types";
import { Barcode } from "@/components/ui/barcode";
import { Button, buttonClasses } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { cx } from "@/components/ui/cx";
import { ImageTile } from "@/components/ui/image-tile";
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
  /** The generation whose ads are shown. Null shows the empty preview. */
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

  let stage;
  if (ready) {
    stage = (
      <div className={cx("w-full overflow-hidden rounded-lg transition-[aspect-ratio] duration-300", ratioBox[ratio])}>
        <ImageTile src={selected.url} alt={selected.alt} sizes="(min-width: 1024px) 480px, 100vw" className="size-full" />
      </div>
    );
  } else if (generation) {
    stage = <AdTile status={generation.status} size="large" className={cx("w-full", ratioBox["4:5"])} />;
  } else {
    stage = (
      <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 rounded-lg border-[1.5px] border-dashed border-line text-center">
        <span className="grid size-12 place-items-center rounded-md bg-sand">
          <ImageIcon aria-hidden className="size-6 text-ink-muted" strokeWidth={1.75} />
        </span>
        <span className="text-body text-ink-muted">Your ad shows up here.</span>
      </div>
    );
  }

  return (
    <StudioPanel aria-label="Preview" className={cx("lg:h-full", className)}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:overflow-y-auto">
        <div className="flex gap-3">
          <div className="min-w-0 flex-1">{stage}</div>
          <Barcode orientation="vertical" className="hidden w-4 shrink-0 xl:flex" />
        </div>

        {generation && generation.status !== "failed" ? (
          <ul aria-label="Variations" className="grid grid-cols-3 gap-3 pr-0 xl:pr-7">
            {Array.from({ length: done ? generation.assets.length : generation.variations }, (_, i) => {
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
      </div>

      <div className="mt-4 flex flex-wrap gap-2 md:gap-3">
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
    </StudioPanel>
  );
}
