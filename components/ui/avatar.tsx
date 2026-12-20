import Image from "next/image";
import { cx } from "./cx";

type AvatarProps = {
  src: string;
  alt: string;
  size?: 36 | 40 | 48;
  className?: string;
};

/** A round profile photo. */
export function Avatar({ src, alt, size = 48, className }: AvatarProps) {
  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={cx("shrink-0 rounded-full bg-mint object-cover", { 36: "size-9", 40: "size-10", 48: "size-12" }[size], className)}
    />
  );
}
