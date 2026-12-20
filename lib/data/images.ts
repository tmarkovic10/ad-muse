// Turns an Asset's Cloudinary public id into a URL the browser can load.
// No URL is stored (docs/data-model.md §3). This is the one place the Cloudinary plan
// replaces with signed URLs.

/**
 * Development rows seeded from public/samples use public ids "samples/<file>/<assetId>"
 * (prompts/04-database.md), served from /samples/<file>.png. Real images aren't connected yet.
 */
export function imageUrl(publicId: string): string {
  const [folder, file] = publicId.split("/");
  if (folder === "samples" && file) return `/samples/${file}.png`;
  throw new Error(`No URL for image ${publicId}: Cloudinary isn't connected yet.`);
}
