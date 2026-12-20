import Image from "next/image";
import type { ReactNode } from "react";
import { CornerFrame } from "@/components/ui/corner-frame";
import { cx } from "@/components/ui/cx";

type AuthCardProps = {
  /** The mint label above the heading, such as "Sign in". */
  eyebrow: string;
  title: ReactNode;
  subtitle: string;
  /** The product photo beside the form. Hidden below lg. */
  photo: { src: string; alt: string };
  /** The short line on the frosted card over the photo. */
  quote: string;
  /** Which side the photo is on, as in each design. */
  photoSide: "left" | "right";
  /** Clerk's form. */
  children: ReactNode;
};

/** The sign in and sign up layout: our heading, Clerk's form, and a product photo. */
export function AuthCard({ eyebrow, title, subtitle, photo, quote, photoSide, children }: AuthCardProps) {
  const form = (
    <div className="relative min-w-0 px-2 py-6 sm:px-6 lg:px-12 lg:py-8">
      {/* The faint ring and line behind the heading, clipped on their own so the form never is. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute -left-16 top-4 size-104 rounded-full border border-line-soft" />
        <span className="absolute right-16 top-6 h-px w-48 -rotate-45 bg-line-soft" />
      </div>

      <div className="relative mx-auto flex max-w-xl flex-col">
        <span className="self-start rounded-full bg-mint px-5 py-2 font-mono text-base uppercase tracking-label text-ink">
          {eyebrow}
        </span>
        <h1 className="mt-6 font-display text-display-sm text-ink lg:text-display-md">{title}</h1>
        <p className="mt-4 font-mono text-base text-ink-muted lg:text-lg">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );

  const picture = (
    <div className="relative hidden h-full min-h-180 overflow-hidden rounded-xl bg-mint lg:block">
      <Image src={photo.src} alt={photo.alt} fill priority sizes="(min-width: 1024px) 45vw, 0px" className="object-cover" />
      <div className="absolute right-8 top-12 max-w-60 rounded-lg border border-cream/70 bg-cream/70 px-7 py-6 backdrop-blur-md">
        <p className="font-mono text-lg leading-snug text-ink">{quote}</p>
        <span aria-hidden className="mt-4 block h-1 w-20 rounded-full bg-teal" />
      </div>
    </div>
  );

  const [left, right] = photoSide === "left" ? [picture, form] : [form, picture];

  // Both designs frame the whole card, and frame the left column again. Below lg the
  // photo is hidden, so only the outer frame and the form are left.
  return (
    <CornerFrame className="grid flex-1 gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-0 lg:py-0">
      <CornerFrame className={cx("min-w-0 lg:p-4 max-lg:[&>span]:hidden", photoSide === "left" && "max-lg:hidden")}>
        {left}
      </CornerFrame>
      <div className={cx("min-w-0 lg:py-6 lg:pr-8", photoSide === "right" && "max-lg:hidden")}>{right}</div>
    </CornerFrame>
  );
}
