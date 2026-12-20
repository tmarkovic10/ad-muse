import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

type PanelProps = Omit<ComponentProps<"section">, "title"> & {
  title?: ReactNode;
};

/** A section card: thin line border, large radius, a display title. */
export function Panel({ title, className, children, ...props }: PanelProps) {
  return (
    <section
      className={cx("min-w-0 rounded-lg border border-line p-5 md:p-6", className)}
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
