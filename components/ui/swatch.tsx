import { cx } from "./cx";

type SwatchProps = {
  name: string;
  hex: string;
  /** The Tailwind background class for the token, for example "bg-mint". */
  colorClass: string;
};

/** One color token: a box, its name and its value. */
export function Swatch({ name, hex, colorClass }: SwatchProps) {
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <span className={cx("aspect-[6/5] w-full rounded-md border border-line", colorClass)} />
      <figcaption className="leading-tight">
        <span className="block text-sm font-semibold">{name}</span>
        <span className="block font-mono text-sm uppercase">{hex}</span>
      </figcaption>
    </figure>
  );
}
