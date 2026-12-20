"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { cx, disabledLook, focusRing } from "./cx";

export type ChipOption = { value: string; label: string; disabled?: boolean };

type ChipGroupProps = {
  /** Names the group for screen readers, for example "Aspect ratio". */
  label: string;
  options: ChipOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
};

/** A single choice radio group drawn as chips. Arrow keys move the choice. */
export function ChipGroup({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  className,
}: ChipGroupProps) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value);
  const selected = value ?? inner;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function choose(next: string) {
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const enabled = options.filter((o) => !o.disabled);
    const current = enabled.findIndex((o) => o.value === options[index].value);
    const next = enabled[(current + step + enabled.length) % enabled.length];
    choose(next.value);
    refs.current[options.indexOf(next)]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} className={cx("flex flex-wrap gap-2.5", className)}>
      {options.map((option, index) => {
        const isSelected = option.value === selected;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={option.disabled}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => choose(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cx(
              "h-8 min-w-19 rounded-full px-4 font-mono text-sm transition active:scale-[0.97]",
              isSelected ? "bg-mint" : "border border-line hovered:bg-sand",
              focusRing,
              disabledLook,
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
