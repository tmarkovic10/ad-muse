import type { ComponentProps, ReactNode } from "react";
import { cx, disabledLook, focusRing } from "./cx";

type IconButtonProps = Omit<ComponentProps<"button">, "children"> & {
  /** Read by screen readers, since the button has no visible text. */
  label: string;
  icon: ReactNode;
  variant?: "outline" | "round";
  /** For toggles like favorite. Leave undefined for plain buttons. */
  pressed?: boolean;
};

/** A button with only an icon. Pressed fills it with ink. */
export function IconButton({
  label,
  icon,
  variant = "outline",
  pressed,
  className,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      className={cx(
        "inline-flex shrink-0 items-center justify-center border transition active:scale-[0.97] disabled:active:scale-100 [&_svg]:size-5",
        variant === "outline" ? "h-10 w-11 rounded-md" : "size-12 rounded-full",
        pressed ? "border-ink bg-ink text-cream [&_svg]:fill-current" : "border-line text-ink hovered:bg-mint",
        focusRing,
        disabledLook,
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
}
