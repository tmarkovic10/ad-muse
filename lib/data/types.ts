// The view types the studio's components take as props.
// Only lib/data/ knows where these come from (sample data now, Prisma later),
// so swapping the source never touches a component.

import type { PlanKey } from "@/lib/plans";

/**
 * Who is asking. workspaceId decides what they can see: their own user id for personal, or the
 * open team's Clerk organization id. userId only says who made something.
 */
export type Caller = { userId: string; workspaceId: string };

/**
 * A caller and the plan of their open workspace, for code that spends generations or checks a feature.
 * Finishing, failing and refunding a job take only a Caller, so a plan that changes meanwhile can't matter.
 */
export type Member = Caller & { plan: PlanKey };

export type GenerationStatus = "queued" | "running" | "succeeded" | "failed";

export type Asset = {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
};

export type AdAction = "generate" | "edit" | "background" | "remove";

/** The shapes an ad can be shown and downloaded in. */
export type AspectRatio = "1:1" | "4:5" | "16:9";

/** One ad in one shape, with its headline under the photo. */
export type Picture = { previewUrl: string; downloadUrl: string };

/** The paid 16:9 version of one ad, while it is being made or after it failed. */
export type Fill = { id: string; status: GenerationStatus; error: string | null };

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
  /** Drawn under the photo, in every shape. */
  headline: string | null;
  /** Null until the ad is made. 16:9 is null until its fill is. */
  pictures: Record<AspectRatio, Picture | null> | null;
  /** Its newest 16:9 job. Null when nobody has asked for one. */
  fill: Fill | null;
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
  /** The caller started it, or is an admin of its team. */
  canDelete: boolean;
  /** Its delete started and didn't finish. It can't be opened, only deleted again. */
  deleting: boolean;
};

export type Usage = {
  plan: PlanKey;
  /** Generations used this UTC calendar month. */
  used: number;
  /** Generations allowed this UTC calendar month. */
  limit: number;
  /** What is left of it, never below 0. */
  left: number;
  /** The most concepts one generate can ask for. */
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
  /** How many ads to make. */
  concepts: number;
  /** One per draft, made by the browser. A repeat returns what it already saved. */
  idempotencyKey: string;
};

/** jobIds are the ads to start now. Empty when this was a repeat. */
export type SendResult =
  | { ok: true; chatId: string; jobIds: string[] }
  | { ok: false; error: "photo_used" | "account_deleted" | "not_found" | "ad_not_found" | "nothing_to_remove" | "limit_reached" | "too_many_concepts" };
