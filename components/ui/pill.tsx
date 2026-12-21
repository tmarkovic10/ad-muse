import type { ReactNode } from "react";
import { Box, Zap } from "lucide-react";
import { cx } from "./cx";

type PillVariant = "pro" | "free" | "new" | "ai" | "generated" | "credits";

const variants: Record<PillVariant, string> = {
  pro: "bg-mint",
  free: "bg-sand",
  new: "border border-ink",
  ai: "border border-line",
  generated: "border border-line",
  credits: "bg-mint/60",
};

const icons: Partial<Record<PillVariant, ReactNode>> = {
  pro: <Zap aria-hidden className="size-4 fill-teal-deep text-teal-deep" strokeWidth={1.75} />,
  credits: <Zap aria-hidden className="size-4 fill-teal-deep text-teal-deep" strokeWidth={1.75} />,
  ai: <span aria-hidden className="size-2.5 rounded-full bg-teal" />,
  generated: <Box aria-hidden className="size-4" strokeWidth={1.75} />,
};

type PillProps = {
  variant: PillVariant;
  children: ReactNode;
  className?: string;
};

/** A static label: plan, status or credits. Not interactive. */
export function Pill({ variant, children, className }: PillProps) {
  const small = variant === "ai" || variant === "generated";
  return (
    <span
      className={cx(
        "inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full font-mono uppercase tracking-label text-ink",
        small ? "px-3 text-xs" : "px-4 text-sm",
        variants[variant],
        className,
      )}
    >
      {icons[variant]}
      {children}
    </span>
  );
}
