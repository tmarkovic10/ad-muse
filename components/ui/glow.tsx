import { cx } from "./cx";

/** A decorative blurred teal streak. The parent positions it. */
export function Glow({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "pointer-events-none absolute h-4 w-40 -rotate-55 bg-linear-to-r from-transparent via-glow to-transparent blur-glow",
        className,
      )}
    />
  );
}
