"use client";

import { useEffect, useRef } from "react";
import type { Ad, AdAction } from "@/lib/data/types";
import { AdTile } from "./ad-tile";

type VersionRowProps = {
  /** The original ad first, then its versions, oldest first. One still being made shows as a live tile. */
  versions: Ad[];
  selectedAssetId?: string | null;
  onSelect?: (assetId: string) => void;
};

const captions: Record<Exclude<AdAction, "generate">, string> = {
  edit: "Edit",
  background: "Background",
  remove: "Remove",
};

/** One ad's versions. Picking one shows it, and the next edit starts from it. */
export function VersionRow({ versions, selectedAssetId, onSelect }: VersionRowProps) {
  const list = useRef<HTMLUListElement>(null);

  // Keep the newest version in view as it is added.
  useEffect(() => {
    if (list.current) list.current.scrollLeft = list.current.scrollWidth;
  }, [versions.length]);

  return (
    <section className="flex min-w-0 flex-col gap-2 xl:pr-5">
      <h2 className="font-mono text-xs uppercase tracking-label text-ink-muted">Versions</h2>
      <ul
        ref={list}
        aria-label={`Versions of ${versions[0]?.originalName ?? "this ad"}`}
        className="-m-2 flex gap-3 overflow-x-auto p-2"
      >
        {versions.map(({ id, action, status, asset, originalName }) => (
          <li key={id} className="flex w-20 shrink-0 flex-col gap-1.5">
            <AdTile
              status={status}
              asset={asset ?? undefined}
              selected={asset !== null && asset.id === selectedAssetId}
              onSelect={asset && onSelect ? () => onSelect(asset.id) : undefined}
              className="aspect-square w-full"
              sizes="80px"
            />
            <span className="truncate text-center font-mono text-xs text-ink-muted">
              {action === "generate" ? originalName : captions[action]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
