import { cx } from "./cx";

/** The AdMuse mark and wordmark. */
export function Logo({ className, showWordmark = true }: { className?: string; showWordmark?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-2 md:gap-3", className)}>
      <svg
        viewBox="0 0 64 32"
        aria-hidden
        className="h-8 w-16 fill-teal-deep"
      >
        <ellipse cx="9" cy="10" rx="8" ry="7" />
        <path d="M21 4c4-3 10-2 11 2L24 28c-1 3-6 3-8 0l-1-4z" />
        <path d="M41 4c4-3 10-2 11 2L44 28c-1 3-6 3-8 0l-1-4z" />
      </svg>
      {showWordmark ? (
        <span className="font-display text-h2 font-bold max-[379px]:sr-only md:text-logo leading-none tracking-tight text-ink">AdMuse</span>
      ) : (
        <span className="sr-only">AdMuse</span>
      )}
    </span>
  );
}
