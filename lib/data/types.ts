// The view types the studio's components take as props.
// Only lib/data/ knows where these come from (sample data now, Prisma later),
// so swapping the source never touches a component.

export type GenerationStatus = "queued" | "running" | "succeeded" | "failed";

export type Asset = {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
};

/** One ad a message asked for, in its own state. */
export type Ad = {
  /** Its newest job. A retry gives the ad a new id in the same place. */
  id: string;
  status: GenerationStatus;
  /** The finished image, once status is succeeded. */
  asset: Asset | null;
  /** Why it failed, in words for the user. */
  error: string | null;
};

export type Generation = {
  /** The id of the message that asked for the ads. */
  id: string;
  /** All its ads together. */
  status: GenerationStatus;
  ads: Ad[];
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: Date;
  /** The product photo sent with this message. */
  photo: Asset | null;
  generation: Generation | null;
};

export type Chat = {
  id: string;
  title: string;
  /** The product photo the user uploaded to start the chat. */
  product: Asset | null;
  /** The variation shown in the preview. Cheap presentation data. */
  selectedAssetId: string | null;
  messages: Message[];
};

export type ChatSummary = {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  updatedAt: Date;
};

export type Usage = {
  plan: "free" | "pro";
  /** Generations used this UTC calendar month. */
  used: number;
  /** Generations allowed this UTC calendar month. */
  limit: number;
  /** The most concepts one generate can ask for (2 on Free, 4 on Pro). */
  maxVariations: number;
};

export type SendInput = {
  prompt: string;
  /** One per draft, made by the browser. A repeat returns what it already saved. */
  idempotencyKey: string;
};

/** jobIds are the ads to start now. Empty when this was a repeat. */
export type SendResult =
  | { ok: true; chatId: string; jobIds: string[] }
  | { ok: false; error: "photo_used" | "account_deleted" | "not_found" };
