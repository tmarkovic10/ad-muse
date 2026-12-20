import Link from "next/link";
import type { ReactNode } from "react";
import { Bell, ChevronDown } from "lucide-react";
import { Avatar } from "./avatar";
import { cx, focusRing } from "./cx";
import { IconButton } from "./icon-button";
import { Logo } from "./logo";
import { Pill } from "./pill";

export type TopNavLink = { href: string; label: string; icon: ReactNode; active?: boolean };

type TopNavProps = {
  links: TopNavLink[];
  credits: number;
  avatarSrc: string;
  className?: string;
};

function NavLink({ link, className }: { link: TopNavLink; className?: string }) {
  return (
    <Link
      href={link.href}
      aria-current={link.active ? "page" : undefined}
      className={cx(
        "inline-flex h-11 items-center justify-center gap-3 rounded-full px-8 font-mono text-base uppercase tracking-label transition [&_svg]:size-5.5 [&_svg]:shrink-0",
        link.active ? "bg-ink text-cream" : "text-ink hovered:bg-sand",
        focusRing,
        className,
      )}
    >
      {link.icon}
      {link.label}
    </Link>
  );
}

/** The app header. Presentational: the caller passes credits and the avatar. */
export function TopNav({ links, credits, avatarSrc, className }: TopNavProps) {
  return (
    <header className={cx("rounded-xl border border-line px-3 py-3 lg:px-7", className)}>
      <div className="flex items-center gap-2 lg:gap-4">
        <Link href="/" className={cx("rounded-sm", focusRing)}>
          <Logo className="[&_svg]:h-6 [&_svg]:w-12 lg:[&_svg]:h-8 lg:[&_svg]:w-16" />
        </Link>

        <nav aria-label="Main" className="mx-auto hidden items-center gap-6 lg:flex">
          {links.map((link) => (
            <NavLink key={link.label} link={link} />
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:gap-6">
          <Pill variant="credits" className="px-3 lg:px-4">
            {credits}
            <span className="hidden lg:inline">credits</span>
            <span className="sr-only lg:hidden">credits</span>
          </Pill>
          <IconButton label="Notifications" variant="round" icon={<Bell strokeWidth={1.75} />} className="max-lg:size-9" />
          <button
            type="button"
            aria-label="Account menu"
            className={cx("flex items-center gap-2 rounded-full transition hovered:opacity-80", focusRing)}
          >
            <Avatar src={avatarSrc} alt="" size={36} className="lg:size-12" />
            <ChevronDown aria-hidden className="hidden size-5 lg:block" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <nav aria-label="Main" className="mt-3 grid grid-cols-2 gap-2 lg:hidden">
        {links.map((link) => (
          <NavLink key={link.label} link={link} className="h-10 px-4 text-sm" />
        ))}
      </nav>
    </header>
  );
}
