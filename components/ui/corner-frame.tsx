import type { ComponentProps } from "react";
import { cx } from "./cx";

const corner = "pointer-events-none absolute size-6 border-ink";

/** Draws four L-shaped brackets at the corners of its box. */
export function CornerFrame({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div className={cx("relative", className)} {...props}>
      <span aria-hidden className={cx(corner, "left-0 top-0 rounded-tl-sm border-l-2 border-t-2")} />
      <span aria-hidden className={cx(corner, "right-0 top-0 rounded-tr-sm border-r-2 border-t-2")} />
      <span aria-hidden className={cx(corner, "bottom-0 left-0 rounded-bl-sm border-b-2 border-l-2")} />
      <span aria-hidden className={cx(corner, "bottom-0 right-0 rounded-br-sm border-b-2 border-r-2")} />
      {children}
    </div>
  );
}
