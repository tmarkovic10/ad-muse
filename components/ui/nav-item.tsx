import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx, focusRing } from "./cx";

type NavItemProps = ComponentProps<typeof Link> & {
  icon: ReactNode;
  active?: boolean;
};

/** A menu row. Active is yellow and marked as the current page. */
export function NavItem({ icon, active = false, className, children, ...props }: NavItemProps) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex h-8 items-center gap-4 rounded-full px-4 text-sm transition [&_svg]:size-4.5 [&_svg]:shrink-0",
        active ? "bg-yellow font-medium" : "border border-ink/70 hovered:bg-mint",
        focusRing,
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </Link>
  );
}
