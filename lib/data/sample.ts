// SAMPLE data for the studio until the database exists (prompts/02-studio.md).
// Only lib/data/studio.ts reads this file. Each chat shows one ad state.

import type { Asset, Chat, Generation, Message, Usage } from "./types";
import { adPhotos, productPhotos, type SamplePhoto } from "./sample-photos";

export const SAMPLE_USER_ID = "user_sample";
export const OTHER_USER_ID = "user_other";

/** Opening this chat id makes getChat throw, to show the error state. */
export const BROKEN_CHAT_ID = "sample-broken";

export type SampleChat = Chat & { ownerId: string };

const at = (iso: string) => new Date(iso);

function photo(id: string, { src, width, height }: SamplePhoto, alt: string): Asset {
  return { id, url: src, alt, width, height };
}

function user(id: string, text: string, createdAt: string): Message {
  return { id, role: "user", text, createdAt: at(createdAt), generation: null };
}

function assistant(id: string, text: string, createdAt: string, generation: Generation | null = null): Message {
  return { id, role: "assistant", text, createdAt: at(createdAt), generation };
}

// One sample ad per product, so each succeeded generation shows a single variation.
const perfumeAds = [photo("asset_perfume_1", adPhotos.perfume, "Perfume bottle on water among white lilies")];
const skincareAds = [photo("asset_skincare_1", adPhotos.skincare, "Skincare cream jar on water among white lilies")];
const coffeeAds = [photo("asset_coffee_1", adPhotos.coffee, "Takeaway coffee cup on water with lilies and beans")];

export const sampleChats: SampleChat[] = [
  {
    id: "perfume-campaign",
    ownerId: SAMPLE_USER_ID,
    title: "Perfume Campaign",
    product: photo("asset_perfume_src", productPhotos.perfume, "Pink perfume bottle with a silver cap"),
    selectedAssetId: perfumeAds[0].id,
    messages: [
      user("msg_p1", "Create a luxury perfume campaign for our new fragrance.", "2026-12-20T10:24:00Z"),
      assistant(
        "msg_p2",
        "Got it. I'll generate a high-end product ad with a refined, editorial look.\n\nPrefer any specific style or mood?",
        "2026-12-20T10:24:00Z",
      ),
      user(
        "msg_p3",
        "Luxurious, modern, minimal. Use soft light, flower elements, and an elegant headline.",
        "2026-12-20T10:25:00Z",
      ),
      assistant("msg_p4", "Perfect. Here is an ad concept for your perfume.", "2026-12-20T10:25:00Z", {
        id: "gen_perfume",
        status: "succeeded",
        variations: 1,
        assets: perfumeAds,
        refunded: false,
      }),
    ],
  },
  {
    id: "sneaker-launch",
    ownerId: SAMPLE_USER_ID,
    title: "Sneaker Launch",
    product: photo("asset_sneaker_src", productPhotos.sneaker, "White and black low-top sneaker"),
    selectedAssetId: null,
    messages: [
      user("msg_s1", "Launch ad for our new sneaker. Bright, energetic, studio light.", "2026-10-26T15:02:00Z"),
      assistant("msg_s2", "On it. Making 2 versions now.", "2026-10-26T15:02:00Z", {
        id: "gen_sneaker",
        status: "running",
        variations: 2,
        assets: [],
        refunded: false,
      }),
    ],
  },
  {
    id: "headphone-ad",
    ownerId: SAMPLE_USER_ID,
    title: "Headphone Ad",
    product: photo("asset_headphone_src", productPhotos.headphones, "Black over-ear headphones"),
    selectedAssetId: null,
    messages: [
      user("msg_h1", "A bold ad for our headphones. Yellow, graphic, lots of contrast.", "2026-10-25T09:40:00Z"),
      assistant("msg_h2", "You're in line. I'll start in a moment.", "2026-10-25T09:40:00Z", {
        id: "gen_headphone",
        status: "queued",
        variations: 2,
        assets: [],
        refunded: false,
      }),
    ],
  },
  {
    id: "skincare-product",
    ownerId: SAMPLE_USER_ID,
    title: "Skincare Product",
    // No product shot in public/samples for this one; the sidebar shows its ad instead.
    product: null,
    selectedAssetId: skincareAds[0].id,
    messages: [
      user("msg_k1", "Clean, calm ad for our face cream. Water, lilies, soft green.", "2026-10-24T18:10:00Z"),
      assistant("msg_k2", "Here is an ad concept for your cream.", "2026-10-24T18:11:00Z", {
        id: "gen_skincare_1",
        status: "succeeded",
        variations: 1,
        assets: skincareAds,
        refunded: false,
      }),
      user("msg_k3", "Try two more with warmer light.", "2026-10-24T18:12:00Z"),
      assistant("msg_k4", "That didn't work. Your credits were refunded.", "2026-10-24T18:13:00Z", {
        id: "gen_skincare",
        status: "failed",
        variations: 2,
        assets: [],
        refunded: true,
      }),
    ],
  },
  {
    id: "coffee-brand",
    ownerId: SAMPLE_USER_ID,
    title: "Coffee Brand",
    product: photo("asset_coffee_src", productPhotos.mug, "Cream and caramel travel mug"),
    selectedAssetId: coffeeAds[0].id,
    messages: [
      user("msg_c1", "Fresh morning ad for our coffee. Calm, light, a little floral.", "2026-10-22T08:05:00Z"),
      assistant("msg_c2", "Here is an ad concept for your coffee.", "2026-10-22T08:06:00Z", {
        id: "gen_coffee",
        status: "succeeded",
        variations: 1,
        assets: coffeeAds,
        refunded: false,
      }),
    ],
  },
  {
    // Belongs to someone else, so the sample user gets 404 for it.
    id: "other-users-chat",
    ownerId: OTHER_USER_ID,
    title: "Not yours",
    product: null,
    selectedAssetId: null,
    messages: [user("msg_o1", "Someone else's chat.", "2026-12-01T12:00:00Z")],
  },
];

export const sampleUsage: Record<string, Usage> = {
  [SAMPLE_USER_ID]: { plan: "pro", used: 12, limit: 200, maxVariations: 4 },
};
