import { Calendar, Pencil } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { CornerFrame } from "@/components/ui/corner-frame";
import { cx, focusRing } from "@/components/ui/cx";
import { ImageTile } from "@/components/ui/image-tile";
import { Logo } from "@/components/ui/logo";
import { formatMonth } from "@/components/studio/format";
import type { Profile } from "@/lib/account/clerk";
import { ClerkWindow } from "./clerk-window";

type PhotoProps = { profile: Profile; width: number; radius: "lg" | "xl"; sizes: string; className: string; lettersClassName: string };

/** Their Clerk photo, or their initials on mint when they have none. */
function Photo({ profile, width, radius, sizes, className, lettersClassName }: PhotoProps) {
  if (profile.photo) {
    return <ImageTile src={`${profile.photo}?width=${width}`} alt="" sizes={sizes} radius={radius} className={className} />;
  }
  return (
    <div aria-hidden className={cx("grid place-items-center bg-mint font-display font-bold", { lg: "rounded-lg", xl: "rounded-xl" }[radius], className, lettersClassName)}>
      {profile.initials}
    </div>
  );
}

/** The large picture beside the page, on wide screens only: the small one below shows the same. */
export function Portrait({ profile }: { profile: Profile }) {
  return (
    <CornerFrame className="p-5">
      <div className="relative">
        <Photo profile={profile} width={800} radius="lg" sizes="30vw" className="aspect-5/6 w-full" lettersClassName="text-specimen" />
        <div aria-hidden className={cx("absolute inset-x-0 bottom-0 flex items-end justify-between rounded-b-lg p-5", profile.photo ? "bg-linear-to-t from-ink/60 to-transparent pt-20 text-cream [&_svg]:fill-cream" : "[&_svg]:fill-ink")}>
          <p className="font-mono text-base uppercase leading-relaxed">
            AdMuse
            <br />
            Creative
            <br />
            Profile
          </p>
          <Logo showWordmark={false} className="[&_svg]:h-6 [&_svg]:w-12" />
        </div>
      </div>
    </CornerFrame>
  );
}

/** Name, email, since when, and the way into Clerk's window. */
export function Person({ profile }: { profile: Profile }) {
  return (
    <section aria-label="Your details" className="flex flex-wrap items-center gap-x-9 gap-y-5">
      <div className="relative shrink-0">
        <Photo profile={profile} width={260} radius="xl" sizes="124px" className="size-20 md:size-31" lettersClassName="text-h2 md:text-h1" />
        <ClerkWindow label="Change your photo" className={cx("absolute -bottom-1 -right-2.5 grid size-10 place-items-center rounded-full border border-ink bg-cream transition hovered:bg-mint", focusRing)}>
          <Pencil aria-hidden strokeWidth={1.75} className="size-4.5" />
        </ClerkWindow>
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-h2 font-bold wrap-anywhere md:text-logo">{profile.name}</h2>
        <p className="mt-2 wrap-anywhere">{profile.email}</p>
        <p className="mt-2 flex items-center gap-3 text-sm md:text-body">
          <Calendar aria-hidden strokeWidth={1.75} className="size-5 shrink-0" />
          Member since {formatMonth(profile.memberSince)}
        </p>
      </div>
      <ClerkWindow className={buttonClasses({ variant: "secondary", className: "max-md:w-full" })}>
        <Pencil aria-hidden strokeWidth={1.75} className="size-4.5" />
        Edit profile
      </ClerkWindow>
    </section>
  );
}
