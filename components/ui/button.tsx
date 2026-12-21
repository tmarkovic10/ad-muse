import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cx, disabledLook, focusRing } from "./cx";

export type ButtonVariant = "primary" | "action" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-cream hovered:bg-ink/85",
  action: "bg-yellow text-ink hovered:brightness-95",
  secondary: "border-[1.5px] border-ink text-ink hovered:bg-sand",
  ghost: "bg-mint text-ink hovered:brightness-95",
  danger: "bg-danger text-cream hovered:brightness-95",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 gap-2 px-4 font-mono text-xs uppercase tracking-label",
  md: "h-10 gap-2 px-6 font-mono text-sm uppercase tracking-label",
  lg: "h-14 gap-3 px-8 font-sans text-xl font-semibold",
};

/** The classes for a button look, for links that should look like buttons. */
export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cx(
    "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-full transition active:scale-[0.97] disabled:active:scale-100",
    focusRing,
    disabledLook,
    variants[variant],
    sizes[size],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
};

/** A pill shaped button. Loading swaps the icon for a spinner and blocks clicks. */
export function Button({
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden className="size-[1.15em] animate-spin" /> : icon}
      {children}
      {iconRight}
    </button>
  );
}
