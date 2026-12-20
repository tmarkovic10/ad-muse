// SAMPLE photos from public/samples, standing in for the design's images (lib/data/sample-photos.ts).
// There is no portrait or face among them, so the hero shows an ad and the avatar a product shot.

import { adPhotos, productPhotos } from "@/lib/data/sample-photos";

export const placeholders = {
  hero: adPhotos.skincare.src,
  avatar: productPhotos.headphones.src,
  perfume: adPhotos.perfume.src,
  sneaker: adPhotos.sneaker.src,
  coffee: adPhotos.coffee.src,
};

// The palette as shown on the page. Must match the @theme values in app/globals.css.
export const palette = [
  { name: "Cream", hex: "#FAF6ED", colorClass: "bg-cream" },
  { name: "Ink", hex: "#0B0F1A", colorClass: "bg-ink" },
  { name: "Mint", hex: "#CDEFE4", colorClass: "bg-mint" },
  { name: "Teal", hex: "#6ECFC0", colorClass: "bg-teal" },
  { name: "Yellow", hex: "#FFD45C", colorClass: "bg-yellow" },
];

// Proposed tokens (not in the design). Must match app/globals.css.
export const proposedColors = [
  { name: "Teal deep", hex: "#1FB89C", colorClass: "bg-teal-deep" },
  { name: "Sand", hex: "#EFEAE0", colorClass: "bg-sand" },
  { name: "Line", hex: "Ink 28%", colorClass: "bg-line" },
  { name: "Line soft", hex: "Ink 12%", colorClass: "bg-line-soft" },
  { name: "Ink muted", hex: "Ink 60%", colorClass: "bg-ink-muted" },
  { name: "Danger", hex: "#C2410C", colorClass: "bg-danger" },
];
