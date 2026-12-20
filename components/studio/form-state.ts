// The contract between the studio's forms and the server action the page passes in.
// Components never import the action itself, so it can change without touching them.

export type PromptFormState =
  | { status: "idle" }
  | { status: "error"; message: string; field?: "prompt" };

export type PromptAction = (state: PromptFormState, formData: FormData) => Promise<PromptFormState>;

export const initialPromptState: PromptFormState = { status: "idle" };

export const PROMPT_LIMIT = 500;

export const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const UPLOAD_HINT = "JPG, PNG or WebP · up to 10 MB";

export type AspectRatio = "1:1" | "4:5" | "16:9";
