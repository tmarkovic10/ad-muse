"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cx } from "./cx";

export type InputProps = ComponentProps<"input"> & {
  /** Read by screen readers. The design shows no visible label. */
  label: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  error?: string;
  /** "box" is the form field; "pill" is the 48px chat composer. */
  shape?: "box" | "pill";
};

/** A text field with an optional leading icon, trailing slot and error message. */
export function Input({ label, icon, trailing, error, shape = "box", id, className, disabled, ...props }: InputProps) {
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
          "flex items-center gap-3 border bg-cream text-ink transition [&_svg]:size-5 [&_svg]:shrink-0",
          shape === "pill" ? "h-12 rounded-full pl-3 pr-2" : "h-10 rounded-md px-4",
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
