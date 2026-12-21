import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

type PanelProps = Omit<ComponentProps<"section">, "title"> & {
  title?: ReactNode;
  /** "outlined" is the stronger card of the pricing page: an ink border and a larger radius. */
  variant?: "default" | "outlined";
};

const variants = {
  default: "rounded-lg border-line",
  outlined: "rounded-xl border-ink",
};

/** A section card: thin line border, large radius, a display title. */
export function Panel({ title, variant = "default", className, children, ...props }: PanelProps) {
  return (
    <section
      className={cx("min-w-0 border p-5 md:p-6", variants[variant], className)}
      {...props}
    >
      {title ? (
        <h2 className="mb-5 font-display text-h2 font-bold uppercase leading-none">
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}
