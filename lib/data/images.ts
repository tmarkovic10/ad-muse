// Turns an Asset's Cloudinary public id into a URL the browser can load.
// No URL is stored (docs/data-model.md §3): real images get a signed URL on every read.

import { signedImageUrl, type ImageSize } from "@/lib/cloudinary/urls";

/**
 * Development rows seeded from public/samples use public ids "samples/<file>/<assetId>"
 * (prompts/04-database.md), served from /samples/<file>.png. Everything else is private in Cloudinary.
 * Pass only ids read from rows the caller owns.
 */
export function imageUrl(publicId: string, size: ImageSize): string {
  const [folder, file] = publicId.split("/");
  if (folder === "samples" && file) return `/samples/${file}.png`;
  return signedImageUrl(publicId, size);
}
