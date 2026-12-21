// The view types the studio's components take as props.
// Only lib/data/ knows where these come from (sample data now, Prisma later),
// so swapping the source never touches a component.

/**
 * Who is asking. workspaceId decides what they can see: their own user id for personal, or the
 * open team's Clerk organization id. userId only says who made something.
 */
export type Caller = { userId: string; workspaceId: string };

export type GenerationStatus = "queued" | "running" | "succeeded" | "failed";

export type Asset = {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
};

export type AdAction = "generate" | "edit" | "background" | "remove";

/** One ad a message asked for, in its own state. */
export type Ad = {
  /** Its newest job. A retry gives the ad a new id in the same place. */
  id: string;
  status: GenerationStatus;
  /** The finished image, once status is succeeded. */
  asset: Asset | null;
  /** Why it failed, in words for the user. */
  error: string | null;
  action: AdAction;
  /** The ad this one and all its versions come from. Itself for a generated ad, null until that is made. */
  originalId: string | null;
  /** The original's name, for example "Ad 2". Null until it is made. */
  originalName: string | null;
};

export type Generation = {
  /** The id of the message that asked for the ads. */
  id: string;
  /** All its ads together. */
  status: GenerationStatus;
  ads: Ad[];
};

export type Sender = {
  /** "You", their name or email from Clerk, or "Teammate" when Clerk has neither. */
  name: string;
  initials: string;
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** Who sent a prompt. Null on replies. */
  authorId: string | null;
  /** Their name, in a team's chat only (lib/data/authors.ts). */
  sender: Sender | null;
  /** What an edit was asked of, for example "Background · Ad 2". */
  label: string | null;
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

export type EditInput = {
  action: "edit" | "background" | "remove";
  /** The version to start from. */
  sourceAssetId: string;
  /** Empty only for a background. */
  prompt: string;
  idempotencyKey: string;
};

export type SendInput = {
  prompt: string;
  /** One per draft, made by the browser. A repeat returns what it already saved. */
  idempotencyKey: string;
};

/** jobIds are the ads to start now. Empty when this was a repeat. */
export type SendResult =
  | { ok: true; chatId: string; jobIds: string[] }
  | { ok: false; error: "photo_used" | "account_deleted" | "not_found" | "ad_not_found" | "nothing_to_remove" };
