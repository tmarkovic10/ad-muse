"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Fill, Generation } from "@/lib/data/types";

const POLL_MS = 2_000;

type AdState = { id: string; status: string };

const signature = (ads: AdState[]) => ads.map((ad) => `${ad.id}:${ad.status}`).join();

const isLive = (ad: AdState) => ad.status === "queued" || ad.status === "running";

/** While an ad or its 16:9 version is being made, asks for its state every 2 s and refreshes the page when one changes. */
export function useLiveAds(generations: Generation[]) {
  const router = useRouter();
  // A string, so the effect restarts only when a state really changes.
  const fills = generations.flatMap((g) => g.ads.flatMap((ad): Fill[] => (ad.fill ? [ad.fill] : [])));
  const live = [
    ...generations.filter((g) => g.ads.some(isLive)).map((g) => `/api/messages/${g.id}|${signature(g.ads)}`),
    ...fills.filter(isLive).map((fill) => `/api/fills/${fill.id}|${signature([fill])}`),
  ].join(";");

  useEffect(() => {
    if (!live) return;
    const shown = live.split(";").map((entry) => {
      const [url = "", ads] = entry.split("|");
      return { url, ads };
    });
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function check() {
      const changed = await Promise.all(
        shown.map(async ({ url, ads }) => {
          try {
            const response = await fetch(url, { signal: stop.signal });
            if (!response.ok) return false;
            const body = (await response.json()) as { ads: AdState[] };
            return signature(body.ads) !== ads;
          } catch {
            // Offline or signed out. The next check tries again.
            return false;
          }
        }),
      );
      if (stop.signal.aborted) return;
      if (changed.some(Boolean)) router.refresh();
      timer = setTimeout(check, POLL_MS);
    }

    timer = setTimeout(check, POLL_MS);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [live, router]);
}
