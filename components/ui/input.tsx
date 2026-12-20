"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cx } from "./cx";

export type InputProps = ComponentProps<"input"> & {
  /** Read by screen readers. The design shows no visible label. */
  label: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  error?: string;
};

/** A text field with an optional leading icon, trailing slot and error message. */
export function Input({ label, icon, trailing, error, id, className, disabled, ...props }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;

  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div
        className={cx(
          "flex h-10 items-center gap-3 rounded-md border bg-cream px-4 text-ink transition [&_svg]:size-5 [&_svg]:shrink-0",
          error
            ? "border-danger within-focused:ring-2 within-focused:ring-danger/30"
            : "border-line within-hovered:border-ink/50 within-focused:border-ink within-focused:ring-2 within-focused:ring-teal",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        {icon}
        <input
          id={inputId}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-muted disabled:cursor-not-allowed"
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
