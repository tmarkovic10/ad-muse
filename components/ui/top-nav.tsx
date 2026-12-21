import Link from "next/link";
import type { ReactNode } from "react";
import { Bell } from "lucide-react";
import { PLANS, type PlanKey } from "@/lib/plans";
import { cx, focusRing } from "./cx";
import { IconButton } from "./icon-button";
import { Logo } from "./logo";
import { Pill } from "./pill";

export type TopNavLink = { href: string; label: string; icon: ReactNode; active?: boolean };

type TopNavProps = {
  links: TopNavLink[];
  /** The open account's or team's plan. Leave out when signed out. */
  plan?: PlanKey;
  /** Generations left this month. Leave out when signed out, or when they can't be read. */
  left?: number;
  /** The account menu trigger, such as the avatar. Leave out when signed out. */
  account?: ReactNode;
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

/**
 * The app header. Presentational: the caller passes the plan, what is left and the account menu.
 * Signed out it shows only the logo and the links, centered.
 */
export function TopNav({ links, plan, left, account, className }: TopNavProps) {
  const signedIn = account !== undefined;

  return (
    <header className={cx("rounded-xl border border-line px-3 py-3 lg:px-7", className)}>
      <div className="flex items-center gap-2 lg:gap-4">
        <div className={cx("flex", !signedIn && "lg:flex-1")}>
          <Link href="/" className={cx("rounded-sm", focusRing)}>
            {/* Signed in, a phone has no room for the name beside the plan and what is left. */}
            <Logo className={cx("[&_svg]:h-6 [&_svg]:w-12 lg:[&_svg]:h-8 lg:[&_svg]:w-16", signedIn && "max-sm:[&>span]:sr-only")} />
          </Link>
        </div>

        <nav aria-label="Main" className="mx-auto hidden items-center gap-6 lg:flex">
          {links.map((link) => (
            <NavLink key={link.label} link={link} />
          ))}
        </nav>

        {signedIn ? (
          <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:gap-6">
            {plan || left !== undefined ? (
              <div className="flex items-center gap-1.5 lg:gap-2">
                {plan ? <Pill variant={PLANS[plan].price > 0 ? "pro" : "free"} className="max-lg:px-2.5">{PLANS[plan].name}</Pill> : null}
                {left !== undefined ? (
                  <Pill variant="credits" className="max-lg:px-2.5">
                    {left}
                    <span className="max-xl:sr-only">generations left</span>
                  </Pill>
                ) : null}
              </div>
            ) : null}
            <IconButton label="Notifications" variant="round" icon={<Bell strokeWidth={1.75} />} className="max-lg:size-9" />
            {account}
          </div>
        ) : (
          <div aria-hidden className="hidden lg:block lg:flex-1" />
        )}
      </div>

      <nav aria-label="Main" className="mt-3 grid grid-cols-2 gap-2 lg:hidden">
        {links.map((link) => (
          <NavLink key={link.label} link={link} className="h-10 px-4 text-sm" />
        ))}
      </nav>
    </header>
  );
}
