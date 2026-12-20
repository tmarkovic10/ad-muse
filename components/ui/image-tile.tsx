import Image from "next/image";
import { cx } from "./cx";

type ImageTileProps = {
  src: string;
  alt: string;
  sizes: string;
  selected?: boolean;
  className?: string;
};

/** A rounded photo. Selected adds the teal glow ring. */
export function ImageTile({ src, alt, sizes, selected, className }: ImageTileProps) {
  return (
    <div
      className={cx(
        "relative overflow-hidden rounded-md bg-mint",
        selected && "shadow-glow",
        className,
      )}
    >
      <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" />
    </div>
  );
}
