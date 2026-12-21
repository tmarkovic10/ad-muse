import Image from "next/image";
import { cx } from "./cx";

type ImageTileProps = {
  src: string;
  alt: string;
  sizes: string;
  selected?: boolean;
  className?: string;
};

/**
 * Photos from Cloudinary arrive as signed URLs, already resized. They skip Next's image
 * optimizer, which would keep and serve its own copy of a private photo.
 */
const isSigned = (src: string) => src.startsWith("https://res.cloudinary.com/");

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
      <Image src={src} alt={alt} fill sizes={sizes} unoptimized={isSigned(src)} className="object-cover" />
    </div>
  );
}
