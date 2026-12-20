import { Clock, Sparkles, TriangleAlert } from "lucide-react";
import type { Asset, GenerationStatus } from "@/lib/data/types";
import { ImageTile } from "@/components/ui/image-tile";
import { cx, focusRing } from "@/components/ui/cx";

type AdTileProps = {
  status: GenerationStatus;
  /** The finished image. Only used when status is succeeded. */
  asset?: Asset;
  selected?: boolean;
  /** Makes a finished tile a button that picks it. */
  onSelect?: () => void;
  /** "tile" for grids, "large" for the preview. */
  size?: "tile" | "large";
  /** Sizes the tile, for example "aspect-square w-full". */
  className?: string;
  /** The next/image sizes hint for a finished tile. */
  sizes?: string;
};

const pending = {
  queued: { icon: Clock, title: "Waiting", detail: "In line", look: "border-[1.5px] border-dashed border-line bg-sand" },
  running: { icon: Sparkles, title: "Generating", detail: "About 30 s", look: "bg-mint" },
  failed: { icon: TriangleAlert, title: "Failed", detail: "Credits refunded", look: "border border-line bg-cream" },
} as const;

/** One ad in one of its four states: waiting, generating, done or failed. */
export function AdTile({ status, asset, selected, onSelect, size = "tile", className, sizes = "160px" }: AdTileProps) {
  if (status === "succeeded" && asset) {
    const image = <ImageTile src={asset.url} alt={asset.alt} sizes={sizes} selected={selected} className="size-full" />;
    if (!onSelect) return <div className={className}>{image}</div>;
    return (
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`Show ${asset.alt}`}
        className={cx("block rounded-md transition active:scale-[0.97] hovered:opacity-90", focusRing, className)}
      >
        {image}
      </button>
    );
  }

  const state = pending[status === "succeeded" ? "running" : status];
  const Icon = state.icon;
  const large = size === "large";
  return (
    <div
      role="status"
      aria-label={`${state.title}. ${state.detail}.`}
      className={cx(
        "@container relative flex flex-col items-center justify-center gap-1.5 overflow-hidden text-center",
        large ? "rounded-lg" : "rounded-md",
        state.look,
        className,
      )}
    >
      {status === "running" ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-shimmer bg-linear-to-r from-transparent via-teal/45 to-transparent"
        />
      ) : null}
      <Icon
        aria-hidden
        strokeWidth={1.75}
        className={cx("relative", large ? "size-8" : "size-5", status === "failed" && "text-danger")}
      />
      <span aria-hidden className={cx("relative font-mono uppercase tracking-label @max-[6.5rem]:hidden", large ? "text-sm" : "text-xs")}>{state.title}</span>
      <span aria-hidden className={cx("relative text-ink-muted @max-[8rem]:hidden", large ? "text-sm" : "text-xs")}>{state.detail}</span>
    </div>
  );
}
