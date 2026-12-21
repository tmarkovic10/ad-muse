// What the Edit, Background and Remove pills ask for (prompts/07-edit-ads.md).
// Edit is a prompt for the image model. Background and Remove are one Cloudinary effect each,
// which changes part of the picture and leaves the rest alone.

import { randomInt } from "node:crypto";

export type EditAction = "edit" | "background" | "remove";

/** Generations recorded per edit. Nothing is charged until billing is built. */
export const EDIT_COST = 1;

/** The full prompt for one edit. Image [1] is the ad and [2] is the chat's product photo. */
function editPrompt(request: string): string {
  return [
    "Edit the product ad in image [1]. Make only the change in the request, and keep everything else in image [1] as it is: composition, camera angle, lighting, background and colors.",
    "Image [2] is the original photo of the same product. Use it only to keep the product's shape, proportions, materials, colors, label and lettering exact. Don't copy its background or framing.",
    "Don't add text, logos, prices or extra products unless the request asks for them.",
    `Request: ${request}`,
  ].join("\n");
}

/**
 * Keeps only letters, numbers, spaces, hyphens and apostrophes. The words go into a signed URL,
 * where , ; / ( ) : and _ are syntax, so anything else could add an effect of its own.
 */
function plainWords(text: string): string {
  return text
    .normalize("NFC")
    .replace(/’/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}' -]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The things to remove. Commas separate them, and a leading "remove" isn't part of the thing. */
function thingsToRemove(text: string): string[] {
  return text
    .split(/[,;\n]+/)
    .map((part) => plainWords(part).replace(/^(please )?(remove|delete|erase) /i, ""))
    .filter((part) => /[\p{L}\p{N}]/u.test(part));
}

function removeEffect(text: string): string | null {
  const things = thingsToRemove(text);
  if (things.length === 0) return null;
  const prompt = things.length === 1 ? things[0] : `(${things.join(";")})`;
  // By default only one match goes, so "the white flowers" would leave some behind.
  return `gen_remove:prompt_${prompt};multiple_true;remove-shadow_true`;
}

/** The seed makes the same words give a new scene each time. A retry keeps it, so it finds the same image. */
function backgroundEffect(text: string, seed: number): string {
  const scene = plainWords(text);
  return `gen_background_replace:${scene ? `prompt_${scene};` : ""}seed_${seed}`;
}

/** What a job saves in its prompt and sends unchanged. Null when the text names nothing to remove. */
export function editInstruction(action: EditAction, text: string): string | null {
  switch (action) {
    case "edit":
      return editPrompt(text);
    case "background":
      return backgroundEffect(text, randomInt(1, 1_000_000));
    case "remove":
      return removeEffect(text);
  }
}
