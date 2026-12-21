"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { Upload } from "lucide-react";
import { cx, focusRing } from "./cx";

export type FileDropPreview = { url: string; name: string };
export type FileDropStatus = "uploading" | "done" | "failed";

const statusText: Record<FileDropStatus, string> = { uploading: "Uploading…", done: "Ready", failed: "Not uploaded" };

type FileDropProps = {
  /** Read by screen readers, for example "Product photo". */
  label: string;
  /** Allowed MIME types, for example ["image/jpeg", "image/png", "image/webp"]. */
  accept: string[];
  maxBytes: number;
  /** The line under the title, for example "JPG, PNG or WebP, up to 10 MB." */
  hint: string;
  /** Called with the file once it passes the type and size checks, or null when cleared. */
  onFileChange?: (file: File | null) => void;
  /** An error from outside, shown under the zone. */
  error?: string;
  /** Where the chosen file's upload is. Leave it out when nothing uploads. */
  status?: FileDropStatus;
  /** Shows "Try again" when the upload failed. */
  onRetry?: () => void;
  disabled?: boolean;
  /** Starts in the chosen state, for showing it on the design system page. */
  defaultPreview?: FileDropPreview;
  /** Starts in the drag over state, for showing it on the design system page. */
  defaultDragOver?: boolean;
  className?: string;
};

function megabytes(bytes: number) {
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}

/**
 * Pick or drop one image. Checks its type and size in the browser and shows it.
 * The file input has no name, so the file is never sent with the form.
 */
export function FileDrop({
  label,
  accept,
  maxBytes,
  hint,
  onFileChange,
  error,
  status,
  onRetry,
  disabled,
  defaultPreview,
  defaultDragOver = false,
  className,
}: FileDropProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<FileDropPreview | null>(defaultPreview ?? null);
  const [dragOver, setDragOver] = useState(defaultDragOver);
  const [ownError, setOwnError] = useState<string | null>(null);
  const shownError = ownError ?? error;

  // Free the object URL of the previous file.
  useEffect(() => {
    const url = preview?.url;
    return () => {
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [preview]);

  function take(file: File | undefined) {
    if (!file) return;
    if (!accept.includes(file.type)) {
      setOwnError(`That file type isn't supported. ${hint}`);
      return;
    }
    if (file.size > maxBytes) {
      setOwnError(`That photo is over ${megabytes(maxBytes)}. Pick a smaller one.`);
      return;
    }
    setOwnError(null);
    setPreview({ url: URL.createObjectURL(file), name: file.name });
    onFileChange?.(file);
  }

  function clear() {
    setPreview(null);
    setOwnError(null);
    if (inputRef.current) inputRef.current.value = "";
    onFileChange?.(null);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragOver(false);
    if (!disabled) take(event.dataTransfer.files[0]);
  }

  const input = (
    <input
      ref={inputRef}
      id={inputId}
      type="file"
      accept={accept.join(",")}
      disabled={disabled}
      aria-label={label}
      aria-invalid={shownError ? true : undefined}
      aria-describedby={shownError ? errorId : undefined}
      onChange={(event) => take(event.target.files?.[0])}
      className="peer sr-only"
    />
  );

  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      {preview ? (
        <div className="flex items-center gap-4 rounded-md border border-line p-3">
          {input}
          <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-mint">
            <Image src={preview.url} alt="" fill sizes="64px" unoptimized className="object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{preview.name}</p>
            <p role="status" className="font-mono text-xs uppercase tracking-label text-ink-muted">
              {status ? statusText[status] : "Product photo"}
            </p>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
              {status === "failed" && onRetry ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={onRetry}
                  className={cx("rounded-sm text-sm underline underline-offset-4 transition hovered:text-ink-muted", focusRing)}
                >
                  Try again
                </button>
              ) : null}
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className={cx("rounded-sm text-sm underline underline-offset-4 transition hovered:text-ink-muted", focusRing)}
              >
                Replace
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={clear}
                className={cx("rounded-sm text-sm underline underline-offset-4 transition hovered:text-ink-muted", focusRing)}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={cx(
            "flex items-center gap-4 rounded-md border border-dashed px-4 py-5 transition",
            "within-focused:ring-2 within-focused:ring-teal within-focused:ring-offset-2 within-focused:ring-offset-cream",
            shownError ? "border-danger" : "border-line",
            dragOver ? "border-teal-deep bg-mint" : !disabled && "within-hovered:border-ink/50 within-hovered:bg-sand",
            disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
          )}
        >
          {input}
          <span className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-cream">
            <Upload aria-hidden className="size-5" strokeWidth={1.75} />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-medium">{dragOver ? "Drop it here" : "Drop a product photo, or browse"}</span>
            <span className="text-xs text-ink-muted">{hint}</span>
          </span>
        </label>
      )}
      {shownError ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}
