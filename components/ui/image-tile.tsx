import Image from "next/image";
import { cx } from "./cx";

type ImageTileProps = {
  src: string;
  alt: string;
  sizes: string;
  selected?: boolean;
  radius?: "md" | "lg" | "xl";
  className?: string;
};

/**
 * Photos from Cloudinary (signed) and Clerk (profile photos) arrive already resized. They skip Next's
 * image optimizer, which would keep and serve its own copy of a private photo.
 */
const isReady = (src: string) => src.startsWith("https://res.cloudinary.com/") || src.startsWith("https://img.clerk.com/");

/** A rounded photo. Selected adds the teal glow ring. */
export function ImageTile({ src, alt, sizes, selected, radius = "md", className }: ImageTileProps) {
  return (
    <div
      className={cx(
        "relative overflow-hidden bg-mint",
        { md: "rounded-md", lg: "rounded-lg", xl: "rounded-xl" }[radius],
        selected && "shadow-glow",
        className,
      )}
    >
      <Image src={src} alt={alt} fill sizes={sizes} unoptimized={isReady(src)} className="object-cover" />
    </div>
  );
}
