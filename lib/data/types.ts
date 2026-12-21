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

export type Generation = {
  id: string;
  status: GenerationStatus;
  /** How many images were asked for. Shown as that many tiles until they exist. */
  variations: number;
  /** The finished images, in order. Empty until the generation succeeds. */
  assets: Asset[];
  /** True when a failed generation gave its credits back. */
  refunded: boolean;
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

export type StartGenerationInput = {
  chatId: string;
  prompt: string;
  mode: "generate" | "edit";
  /** How many concepts to make. */
  variations: number;
};

export type StartGenerationResult =
  | { ok: true; chatId: string }
  | { ok: false; error: "not_connected" | "not_found" | "over_plan" };

export type CreateChatInput = {
  prompt: string;
  /** One per draft, made by the browser. A repeat returns the chat it already made. */
  idempotencyKey: string;
};

export type CreateChatResult =
  | { ok: true; chatId: string }
  | { ok: false; error: "photo_used" | "account_deleted" };
