// SAMPLE photos in public/samples, standing in for the design's product shots and
// generated ads: on the sign in, sign up, pricing and design system pages, and in seeded chats (prompts/02-studio.md).
// The brands on them (Lumière, Brewline) are made up.

export type SamplePhoto = { src: string; width: number; height: number };

const product = (name: string, width = 1448, height = 1086): SamplePhoto => ({
  src: `/samples/product-${name}.png`,
  width,
  height,
});

/** Every sample ad is 4:5. */
const ad = (name: string): SamplePhoto => ({ src: `/samples/ad-${name}.png`, width: 1122, height: 1402 });

/** Product shots, the photos a user uploads. */
export const productPhotos = {
  perfume: product("perfume", 1254, 1254),
  sneaker: product("sneaker"),
  headphones: product("headphones"),
  mug: product("mug"),
};

/** Finished ads, what a generation returns. */
export const adPhotos = {
  perfume: ad("perfume"),
  sneaker: ad("sneaker"),
  headphones: ad("headphones"),
  coffee: ad("coffee"),
  skincare: ad("skincare"),
};
