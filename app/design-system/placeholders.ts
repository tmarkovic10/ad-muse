// PLACEHOLDER photos from Unsplash (free license), standing in for the design's images.
// Replace them with real assets later. The host is allowed in next.config.ts.

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

export const placeholders = {
  heroPortrait: unsplash("1637851496670-2bdc6c548d27"),
  avatar: unsplash("1494790108377-be9c29b29330"),
  perfume: unsplash("1622618991746-fe6004db3a47"), // was 1458538977777, whose label showed a real brand
  lily: unsplash("1674784708699-c535c03034ca"),
  silk: unsplash("1619043518800-7f14be467dca"),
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
