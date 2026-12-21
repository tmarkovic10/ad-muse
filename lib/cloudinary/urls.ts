import { cloudinaryClient } from "./config";

/** The only sizes the server signs. Each one is cheap: no AI effects. */
const SIZES = {
  thumb: { width: 320, height: 320, crop: "fill", gravity: "auto" },
  full: { width: 1200, crop: "limit" },
} as const;

export type ImageSize = keyof typeof SIZES;

/**
 * A signed URL for one private image at one size. The signature covers both, so neither can
 * be changed. It is the SDK's default 8 characters, because this account answers 401 to
 * long_url_signature (npm run check:uploads would catch it). Call it only for rows already read by workspaceId: whoever has the URL can open it.
 */
export function signedImageUrl(publicId: string, size: ImageSize): string {
  const { cloudinary } = cloudinaryClient();
  return cloudinary.url(publicId, {
    type: "authenticated",
    resource_type: "image",
    secure: true,
    sign_url: true,
    analytics: false,
    transformation: [SIZES[size], { fetch_format: "auto", quality: "auto" }],
  });
}
