// Turns an Asset's Cloudinary public id into a URL the browser can load.
// No URL is stored (docs/data-model.md §3): real images get a signed URL on every read.

import { downloadName, downloadUrl, previewUrl } from "@/lib/cloudinary/ad-image";
import { signedImageUrl, type ImageSize } from "@/lib/cloudinary/urls";
import type { AdAction, AspectRatio, Picture } from "./types";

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

type PicturedAd = { publicId: string; headline: string | null; title: string; name: string; action: AdAction };

/** One ad in every shape. 16:9 needs the public id of its stored fill. Sample ads are shown as they are. */
export function adPictures(ad: PicturedAd, fillPublicId: string | null): Record<AspectRatio, Picture | null> {
  const picture = (shape: AspectRatio, publicId: string): Picture => {
    if (publicId.startsWith("samples/")) return { previewUrl: imageUrl(publicId, "full"), downloadUrl: imageUrl(publicId, "full") };
    const drawn = { publicId, shape, headline: ad.headline };
    return { previewUrl: previewUrl(drawn), downloadUrl: downloadUrl(drawn, downloadName(ad.title, ad, shape)) };
  };
  return {
    "1:1": picture("1:1", ad.publicId),
    "4:5": picture("4:5", ad.publicId),
    "16:9": fillPublicId ? picture("16:9", fillPublicId) : null,
  };
}
