import { cx } from "./cx";

// A fixed pattern of bar widths in px, so the barcode renders the same every time.
const BARS = [2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 2, 1, 1, 3, 1, 1, 2, 1, 2, 1, 3, 1, 1];

type BarcodeProps = {
  orientation?: "horizontal" | "vertical";
  className?: string;
};

/** Decorative barcode. Hidden from assistive tech. */
export function Barcode({ orientation = "horizontal", className }: BarcodeProps) {
  const vertical = orientation === "vertical";
  return (
    <div
      aria-hidden
      className={cx(
        "flex text-ink",
        vertical ? "h-44 w-8 flex-col gap-[2px]" : "h-9 w-36 gap-[2px]",
        className,
      )}
    >
      {BARS.map((size, i) => (
        <span
          key={i}
          className="shrink-0 bg-current"
          style={vertical ? { height: size } : { width: size }}
        />
      ))}
    </div>
  );
}
