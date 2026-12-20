"use client";

import { useId, useState, type ChangeEvent, type ComponentProps } from "react";
import { cx } from "./cx";

type TextareaProps = Omit<ComponentProps<"textarea">, "maxLength"> & {
  /** Read by screen readers. The design shows no visible label. */
  label: string;
  /** Shows a live "n / limit" counter. It turns red past the limit; the server enforces it. */
  limit?: number;
  error?: string;
};

/** A multi-line text field with a character counter and an error message. */
export function Textarea({
  label,
  limit,
  error,
  id,
  className,
  disabled,
  value,
  defaultValue,
  onChange,
  rows = 4,
  ...props
}: TextareaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;
  const counterId = `${fieldId}-count`;
  const [innerLength, setInnerLength] = useState(String(defaultValue ?? "").length);
  const length = value === undefined ? innerLength : String(value).length;
  const over = limit !== undefined && length > limit;

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    setInnerLength(event.target.value.length);
    onChange?.(event);
  }

  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={fieldId} className="sr-only">
        {label}
      </label>
      <div
        className={cx(
          "flex flex-col gap-2 rounded-md border bg-cream px-4 py-3 text-ink transition",
          error || over
            ? "border-danger within-focused:ring-2 within-focused:ring-danger/30"
            : "border-line within-hovered:border-ink/50 within-focused:border-ink within-focused:ring-2 within-focused:ring-teal",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <textarea
          id={fieldId}
          rows={rows}
          disabled={disabled}
          value={value}
          defaultValue={defaultValue}
          onChange={handleChange}
          aria-invalid={error || over ? true : undefined}
          aria-describedby={cx(error && errorId, limit !== undefined && counterId) || undefined}
          className="min-h-0 w-full resize-none bg-transparent text-body outline-none placeholder:text-ink-muted disabled:cursor-not-allowed"
          {...props}
        />
        {limit !== undefined ? (
          <span
            id={counterId}
            aria-live="polite"
            className={cx("self-end font-mono text-xs", over ? "text-danger" : "text-ink-muted")}
          >
            {length} / {limit}
          </span>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
