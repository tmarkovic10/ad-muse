// The contract between the studio's forms and the server action the page passes in.
// Components never import the action itself, so it can change without touching them.

export type PromptFormState =
  | { status: "idle" }
  /** Saved in the chat that is already open. */
  | { status: "sent" }
  | { status: "error"; message: string; field?: "prompt" };

export type PromptAction = (state: PromptFormState, formData: FormData) => Promise<PromptFormState>;

/** One signed upload: where the browser sends the photo, and the fields the server signed. */
export type SignedUpload = { uploadId: string; url: string; fields: Record<string, string> };

/** Refused when the page was drawn for another account than the one open now. */
export type CreateUploadAction = (workspaceId: string) => Promise<SignedUpload | { error: string }>;

/** What Send does: new ads from the product photo, or a new version of the selected ad. */
export type PromptMode = "generate" | "edit" | "background" | "remove";

/** Saves which ad the chat shows. */
export type SelectAction = (chatId: string, assetId: string) => Promise<void>;

export type DeleteChatState = { status: "idle" } | { status: "error"; message: string };

/** Deletes the chat named in the form. When it is the open one, it goes back to a new chat. */
export type DeleteChatAction = (state: DeleteChatState, formData: FormData) => Promise<DeleteChatState>;

export const initialPromptState: PromptFormState = { status: "idle" };

export const PROMPT_LIMIT = 500;

export const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const UPLOAD_HINT = "JPG, PNG or WebP, up to 10 MB.";
