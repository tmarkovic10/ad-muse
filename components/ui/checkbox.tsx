import type { ComponentProps, ReactNode } from "react";
import { Check } from "lucide-react";
import { cx } from "./cx";

type CheckboxProps = Omit<ComponentProps<"input">, "type"> & {
  label: ReactNode;
};

/** A native checkbox drawn as a teal box. Works without JavaScript. */
export function Checkbox({ label, className, disabled, ...props }: CheckboxProps) {
  return (
    <label
      className={cx(
        "inline-flex items-center gap-3 text-sm",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className,
      )}
    >
      <span className="relative grid size-5 shrink-0 place-items-center">
        <input
          type="checkbox"
          disabled={disabled}
          className="peer size-5 appearance-none rounded-sm border border-line bg-cream transition outline-none checked:border-teal checked:bg-teal hovered:border-ink/50 checked:hovered:border-teal focused:ring-2 focused:ring-teal focused:ring-offset-2 focused:ring-offset-cream disabled:cursor-not-allowed"
          {...props}
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none absolute size-3.5 text-cream opacity-0 transition peer-checked:opacity-100"
        />
      </span>
      {label}
    </label>
  );
}
