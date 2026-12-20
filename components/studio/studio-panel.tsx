import type { ComponentProps } from "react";
import { CornerFrame } from "@/components/ui/corner-frame";
import { cx } from "@/components/ui/cx";

/** A studio column: a rounded box with corner brackets just inside its border. */
export function StudioPanel({ className, children, ...props }: ComponentProps<"section">) {
  return (
    <section className={cx("min-w-0 rounded-lg border border-line p-2 md:p-3", className)} {...props}>
      <CornerFrame className="flex h-full min-h-0 flex-col p-3 md:p-4">{children}</CornerFrame>
    </section>
  );
}
