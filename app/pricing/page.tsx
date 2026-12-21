import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { FreeButton, ProButton, StartLink, TeamButton, UpgradeOff } from "@/components/pricing/plan-buttons";
import { PlanCard } from "@/components/pricing/plan-card";
import { HeaderSkeleton } from "@/components/studio/skeletons";
import { Barcode } from "@/components/ui/barcode";
import { CornerFrame } from "@/components/ui/corner-frame";
import { Glow } from "@/components/ui/glow";
import { ImageTile } from "@/components/ui/image-tile";
import { getWorkspace } from "@/lib/auth";
import { adPhotos } from "@/lib/data/sample-photos";

export const metadata = { title: "Pricing · AdMuse" };

async function Header() {
  return <AppHeader caller={await getWorkspace()} active="pricing" />;
}

/**
 * /pricing, open to everyone (proxy.ts), so it doesn't call requireWorkspace(). The plans are static.
 * Only the header and the three buttons read the session, each behind its own Suspense.
 */
export default function PricingPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 p-4 md:p-6 lg:gap-10">
      <Suspense fallback={<HeaderSkeleton />}>
        <Header />
      </Suspense>

      <main>
        {/* Phones read heading, plans, photo. From lg the photo is beside the heading, and from 85rem
            under it, with the plans to the right. In rem, because Tailwind can't sort a px width after lg. */}
        <CornerFrame className="grid gap-x-5 gap-y-8 p-4 lg:grid-cols-3 lg:p-6 min-[85rem]:grid-cols-[280px_repeat(3,minmax(0,1fr))] min-[85rem]:grid-rows-[auto_minmax(0,1fr)]">
          <div className="min-w-0 pt-2 lg:col-span-2 lg:self-center min-[85rem]:col-span-1 min-[85rem]:self-start">
            <p className="inline-flex items-center gap-3 rounded-full bg-mint/60 px-5 py-2 font-mono text-base uppercase tracking-label">
              Pricing
              <ArrowRight aria-hidden strokeWidth={1.75} className="size-5" />
            </p>
            <h1 className="mt-8 font-display text-display-sm uppercase">
              Choose
              <br />
              your plan
            </h1>
            <p className="mt-5 max-w-72">Generate, edit, and create <span className="whitespace-nowrap">high-impact</span> product ads with AI.</p>
          </div>

          <div className="grid min-w-0 gap-5 lg:col-span-3 lg:row-start-2 lg:grid-cols-3 min-[85rem]:col-start-2 min-[85rem]:row-span-2 min-[85rem]:row-start-1">
            <PlanCard plan="free">
              <Suspense fallback={<StartLink />}>
                <FreeButton />
              </Suspense>
            </PlanCard>
            <PlanCard plan="pro">
              <Suspense fallback={<UpgradeOff plan="pro" />}>
                <ProButton />
              </Suspense>
            </PlanCard>
            <PlanCard plan="team">
              <Suspense fallback={<UpgradeOff plan="team" />}>
                <TeamButton />
              </Suspense>
            </PlanCard>
          </div>

          <div className="relative min-w-0 lg:col-start-3 lg:row-start-1 min-[85rem]:col-start-1 min-[85rem]:row-start-2">
            <Glow className="-right-2 -top-1 max-[85rem]:hidden min-[85rem]:w-20" />
            <CornerFrame className="h-full p-3">
              <ImageTile
                src={adPhotos.perfume.src}
                alt="A perfume ad: a glass bottle on water among white lilies"
                sizes="(min-width: 85rem) 260px, (min-width: 1024px) 33vw, 100vw"
                className="aspect-4/5 lg:aspect-square min-[85rem]:aspect-auto min-[85rem]:h-full min-[85rem]:min-h-72"
              />
            </CornerFrame>
          </div>
        </CornerFrame>
      </main>

      <footer className="flex items-center justify-between gap-4 px-4 pb-2">
        <Barcode className="opacity-60" />
        <p className="font-mono text-sm uppercase tracking-label text-ink-muted">AdMuse / Pricing</p>
      </footer>
    </div>
  );
}
