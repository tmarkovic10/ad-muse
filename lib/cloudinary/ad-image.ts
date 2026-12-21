// An ad as the preview shows it and as it downloads (prompts/09-headline-resize-download.md):
// its shape, then its headline, as one signed URL. Nothing here is stored, and nothing here runs AI,
// so f_auto and a new headline are cheap. 16:9 starts from the stored fill.
// Server only. Pass only images read from rows the caller owns.

import { cloudinaryClient } from "./config";
import { HEADLINE_WIDTH, headlineSize } from "@/lib/actions/headline";
import type { AdAction, AspectRatio } from "@/lib/data/types";

/** --color-ink and --color-cream from app/globals.css. A URL can't read a CSS variable. */
const INK = "rgb:0b0f1a";
const CREAM = "rgb:faf6ed";

/** The crop happens before the headline, so no shape cuts the text. */
const SHAPES: Record<AspectRatio, string | null> = {
  "1:1": "c_fill,g_auto,h_1024,w_1024",
  "4:5": "c_fill,g_auto,h_1280,w_1024",
  "16:9": null,
};

/** Ink text on a cream label that fits it, at the top. The border is the label's padding. */
function headlineLayer(headline: string): string {
  const style = `Space Grotesk@google_${headlineSize(headline)}_700_center`;
  // Encoded, so no comma, slash or percent sign in the text can add a step of its own.
  const text = encodeURIComponent(headline);
  return [
    `c_fit,co_${INK},l_text:${style}:${text},w_${HEADLINE_WIDTH}`,
    `b_${CREAM}`,
    `bo_28px_solid_${CREAM}`,
    "fl_layer_apply,g_north,y_64",
  ].join("/");
}

/**
 * Cloudinary decodes the URL once and checks the signature against that. So the SDK signs the
 * steps with the headline encoded once, and then they are encoded again for the URL.
 */
function sign(publicId: string, steps: (string | null)[]): string {
  const { cloudinary } = cloudinaryClient();
  const plain = steps.filter(Boolean).join("/");
  const signed = cloudinary.url(publicId, {
    type: "authenticated",
    resource_type: "image",
    secure: true,
    sign_url: true,
    analytics: false,
    raw_transformation: plain,
  });
  const encoded = plain.replace(/%/g, "%25").replace(/ /g, "%20");
  // The SDK only encoded the spaces. A function, because "$&" in a replacement string is special.
  return signed.replace(plain.replace(/ /g, "%20"), () => encoded);
}

export type AdPicture = { publicId: string; shape: AspectRatio; headline: string | null };

const drawing = ({ shape, headline }: AdPicture) => [SHAPES[shape], headline ? headlineLayer(headline) : null];

export function previewUrl(picture: AdPicture): string {
  return sign(picture.publicId, [...drawing(picture), "f_auto/q_auto"]);
}

/** Saves the same picture as a JPG. The name has no extension: Cloudinary adds it. */
export function downloadUrl(picture: AdPicture, name: string): string {
  return sign(picture.publicId, [...drawing(picture), `f_jpg/q_auto:best/fl_attachment:${name}`]);
}

const PLAIN: Record<string, string> = { đ: "d", ð: "d", ø: "o", ł: "l", ß: "ss", æ: "ae", œ: "oe", ı: "i", þ: "th" };
const TITLE_LENGTH = 40;

/** Lowercase letters, digits and hyphens, cut at a word. */
function slug(text: string): string {
  const words = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[đðøłßæœıþ]/g, (letter) => PLAIN[letter] ?? "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (words.length <= TITLE_LENGTH) return words;
  const cut = words.slice(0, TITLE_LENGTH + 1);
  return cut.slice(0, cut.lastIndexOf("-") > 0 ? cut.lastIndexOf("-") : TITLE_LENGTH);
}

/** For example "spring-serum-launch-ad-2-edit-4x5". */
export function downloadName(title: string, ad: { name: string; action: AdAction }, shape: AspectRatio): string {
  return [slug(title) || "admuse", slug(ad.name), ad.action === "generate" ? null : ad.action, shape.replace(":", "x")]
    .filter(Boolean)
    .join("-");
}
