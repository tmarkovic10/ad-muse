import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cx, focusRing } from "./cx";

type ActionCardProps = ComponentProps<typeof Link> & {
  icon: ReactNode;
  title: string;
  description: string;
};

/** A card that is one big link: icon tile, title, description and an arrow. */
export function ActionCard({ icon, title, description, className, ...props }: ActionCardProps) {
  return (
    <Link
      className={cx(
        "group flex items-center gap-3 rounded-lg border border-line p-3.5 transition hovered:border-ink",
        focusRing,
        className,
      )}
      {...props}
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-md bg-mint [&_svg]:size-7">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold">{title}</span>
        <span className="block text-xs text-ink-muted">{description}</span>
      </span>
      <span className="grid size-8 shrink-0 place-items-center rounded-full border-[1.5px] border-ink transition group-hovered:translate-x-0.5">
        <ArrowRight aria-hidden className="size-4" strokeWidth={1.75} />
      </span>
    </Link>
  );
}
