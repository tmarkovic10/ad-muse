// PLACEHOLDER photos from Unsplash (free license), standing in for the design's product
// shots and generated ads until Cloudinary stores real ones (prompts/02-studio.md).
// Photos showing a real brand's label were rejected. The host is allowed in next.config.ts.

const unsplash = (id: string, width: number, height: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&h=${height}&q=80`;

/** A 4:5 ad, the shape the sample generations come in. */
export const adPhoto = (id: string) => unsplash(id, 1200, 1500);

/** A square product shot, the shape the sample uploads come in. */
export const productPhoto = (id: string) => unsplash(id, 800, 800);

export const photoIds = {
  perfumeGold: "1622618991746-fe6004db3a47", // PLACEHOLDER (replaced a bottle whose label showed a real brand)
  perfumeAmber: "1588405748880-12d1d2a59f75", // PLACEHOLDER
  lily: "1674784708699-c535c03034ca", // PLACEHOLDER
  sneakers: "1560769629-975ec94e6a86", // PLACEHOLDER
  headphones: "1505740420928-5e560c06d30e", // PLACEHOLDER
  serum: "1617897903246-719242758050", // PLACEHOLDER
  coffeeCup: "1514432324607-a09d9b4aefdd", // PLACEHOLDER
  coffeeTable: "1509042239860-f550ce710b93", // PLACEHOLDER
};

export const sampleAvatar = unsplash("1494790108377-be9c29b29330", 96, 96); // PLACEHOLDER
