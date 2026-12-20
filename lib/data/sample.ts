// SAMPLE data for the studio until the database exists (prompts/02-studio.md).
// Only lib/data/studio.ts reads this file. Each chat shows one ad state.

import type { Asset, Chat, Generation, Message, Usage } from "./types";
import { adPhoto, photoIds, productPhoto } from "./sample-photos";

export const SAMPLE_USER_ID = "user_sample";
export const OTHER_USER_ID = "user_other";

/** Opening this chat id makes getChat throw, to show the error state. */
export const BROKEN_CHAT_ID = "sample-broken";

export type SampleChat = Chat & { ownerId: string };

const at = (iso: string) => new Date(iso);

function ad(id: string, photo: string, alt: string): Asset {
  return { id, url: adPhoto(photo), alt, width: 1200, height: 1500 };
}

function product(id: string, photo: string, alt: string): Asset {
  return { id, url: productPhoto(photo), alt, width: 800, height: 800 };
}

function user(id: string, text: string, createdAt: string): Message {
  return { id, role: "user", text, createdAt: at(createdAt), generation: null };
}

function assistant(id: string, text: string, createdAt: string, generation: Generation | null = null): Message {
  return { id, role: "assistant", text, createdAt: at(createdAt), generation };
}

const perfumeAds = [
  ad("asset_perfume_1", photoIds.perfumeGold, "Glass perfume bottle in warm sunlight"),
  ad("asset_perfume_2", photoIds.perfumeAmber, "Amber perfume bottle on cream silk"),
  ad("asset_perfume_3", photoIds.lily, "White lily on a soft green background"),
];

const coffeeAds = [
  ad("asset_coffee_1", photoIds.coffeeCup, "Coffee cup seen from above"),
  ad("asset_coffee_2", photoIds.coffeeTable, "Three coffees on a wooden table with plants"),
];

export const sampleChats: SampleChat[] = [
  {
    id: "perfume-campaign",
    ownerId: SAMPLE_USER_ID,
    title: "Perfume Campaign",
    product: product("asset_perfume_src", photoIds.perfumeGold, "Perfume bottle"),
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
      assistant("msg_p4", "Perfect. Here are 3 ad concepts for your perfume.", "2026-12-20T10:25:00Z", {
        id: "gen_perfume",
        status: "succeeded",
        variations: 3,
        assets: perfumeAds,
        refunded: false,
      }),
    ],
  },
  {
    id: "sneaker-launch",
    ownerId: SAMPLE_USER_ID,
    title: "Sneaker Launch",
    product: product("asset_sneaker_src", photoIds.sneakers, "Two colorful sneakers"),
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
    product: product("asset_headphone_src", photoIds.headphones, "Black headphones on yellow"),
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
    product: product("asset_skincare_src", photoIds.serum, "Serum bottle with a dropper"),
    selectedAssetId: null,
    messages: [
      user("msg_k1", "Clean, calm ad for our face serum. Linen, wood, eucalyptus.", "2026-10-24T18:12:00Z"),
      assistant("msg_k2", "That didn't work. Your credits were refunded.", "2026-10-24T18:13:00Z", {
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
    product: product("asset_coffee_src", photoIds.coffeeCup, "Coffee cup"),
    selectedAssetId: coffeeAds[0].id,
    messages: [
      user("msg_c1", "Warm morning ad for our coffee. Cozy, top-down, natural light.", "2026-10-22T08:05:00Z"),
      assistant("msg_c2", "Here are 2 ad concepts for your coffee.", "2026-10-22T08:06:00Z", {
        id: "gen_coffee",
        status: "succeeded",
        variations: 2,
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
