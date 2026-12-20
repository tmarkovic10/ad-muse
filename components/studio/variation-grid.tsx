import type { Generation } from "@/lib/data/types";
import { cx } from "@/components/ui/cx";
import { AdTile } from "./ad-tile";

type VariationGridProps = {
  generation: Generation;
  selectedAssetId?: string | null;
  onSelect?: (assetId: string) => void;
  className?: string;
};

/** A generation's ads as a row of tiles. Before they exist, one tile per variation in its state. */
export function VariationGrid({ generation, selectedAssetId, onSelect, className }: VariationGridProps) {
  const done = generation.status === "succeeded";
  const count = done ? generation.assets.length : generation.variations;

  return (
    <ul
      aria-label={done ? `${count} variations` : `${count} variations, ${generation.status}`}
      className={cx("grid gap-2 md:gap-3", count > 3 ? "grid-cols-4" : "grid-cols-3", className)}
    >
      {Array.from({ length: count }, (_, i) => {
        const asset = done ? generation.assets[i] : undefined;
        return (
          <li key={asset?.id ?? i} className="min-w-0">
            <AdTile
              status={generation.status}
              asset={asset}
              selected={asset ? asset.id === selectedAssetId : false}
              onSelect={asset && onSelect ? () => onSelect(asset.id) : undefined}
              className="aspect-square w-full"
              sizes="(min-width: 1024px) 160px, 30vw"
            />
          </li>
        );
      })}
    </ul>
  );
}
