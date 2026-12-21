// What the Generate pill asks for: the model, the size, the cost and the prompt for each ad.

import type { ImageRequest } from "@/lib/cloudinary/generation";

/** image_to_image only takes the "-edit" ids. */
const MODEL = "gpt-image-2.5-flare-edit";

/** 4:5, the shape of the preview. */
const SIZE = { width: 1024, height: 1280 } as const;

/** Generations per ad. */
export const AD_COST = 1;

/** GPT Image has no seed, so each ad gets its own composition. One ad per line. */
const COMPOSITIONS = [
  "Composition: the product centered at eye level, with calm space around it.",
  "Composition: the product off-center from a lower three-quarter angle, with more of the scene in view.",
  "Composition: a close view of the product filling most of the frame, with its materials and details sharp.",
  "Composition: the product small in a wide, open scene, seen from slightly above.",
];

/** The full prompts for one message, one per ad. Saved with the jobs and sent unchanged. */
export function adPrompts(request: string, count: number): string[] {
  return COMPOSITIONS.slice(0, count).map((composition) =>
    [
      "Create one finished, photorealistic product ad. The product is the one in photo [1].",
      "Keep the product exactly as it is in the photo: same shape, proportions, materials, colors, label and lettering.",
      "Don't add text, logos, prices or extra products unless the request asks for them.",
      composition,
      `Request: ${request}`,
    ].join("\n"),
  );
}

export function imageRequest(prompt: string): ImageRequest {
  return { prompt, model: MODEL, ...SIZE };
}
