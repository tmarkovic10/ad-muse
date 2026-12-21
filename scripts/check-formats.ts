// npm run check:formats
// Proves the headline, the crops and the downloads on real Cloudinary URLs
// (prompts/09-headline-resize-download.md). It uses one private stand-in image and deletes it. No AI, no credits.
// Add "-- <folder>" to save the drawn pictures there and look at them.

import "dotenv/config";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { checkHeadline, headlineLayout, HEADLINE_LIMIT } from "../lib/actions/headline";
import { downloadName, downloadUrl, previewUrl } from "../lib/cloudinary/ad-image";
import { cloudinaryClient } from "../lib/cloudinary/config";
import type { AspectRatio } from "../lib/data/types";

const publicId = `checks/formats-${randomBytes(4).toString("hex")}`;
const folder = process.argv[2];
let failures = 0;

function report(ok: boolean, label: string, detail: unknown = "") {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label}${detail === "" ? "" : ` (${String(detail)})`}`);
}

async function open(url: string, accept = "image/avif,image/webp,*/*") {
  const response = await fetch(url, { headers: { Accept: accept }, signal: AbortSignal.timeout(45_000) });
  const body = Buffer.from(await response.arrayBuffer());
  return { status: response.status, body, headers: response.headers };
}

/** Width and height, from a JPG's frame header. */
function jpgSize(file: Buffer): string {
  for (let at = 2; at < file.length; at += 2 + file.readUInt16BE(at + 2)) {
    const marker = file[at + 1]!;
    if (marker >= 0xc0 && marker <= 0xc2) return `${file.readUInt16BE(at + 7)}x${file.readUInt16BE(at + 5)}`;
  }
  return "not a JPG";
}

const chars = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCharCode(from + i)).join("");

/** Every special letter the rules allow, in groups of 10, so a missing one can be seen in the saved pictures. */
function alphabet(): Record<string, string> {
  const letters = Array.from(`${chars(0xa1, 0xac)}${chars(0xae, 0x17f)}ƠơƯưȘșȚț${chars(0x1ea0, 0x1ef9)}–—‘’“”„•…€™`);
  const groups = Array.from({ length: Math.ceil(letters.length / 10) }, (_, i) => letters.slice(i * 10, i * 10 + 10).join(""));
  const headlines = Array.from({ length: Math.ceil(groups.length / 6) }, (_, i) => groups.slice(i * 6, i * 6 + 6).join(" "));
  return Object.fromEntries(headlines.map((headline, i) => [`letters${i + 1}`, headline]));
}

/** Every headline here must be drawn, on a picture of exactly the right size. */
const HEADLINES: Record<string, string> = {
  short: "Glow, bottled",
  hard: "50% off, today/tonight? Čaj & đus",
  syntax: "a,w_10/e_blur:2000/$(x) %2F {y} #1",
  long: "A cleaner way to start every single morning, made for skin that never slows down",
  wide: Array(7).fill("WWWWWWWWWW").join(" "),
  widestWord: "W".repeat(22),
  narrowWord: "extraordinarilygoodstuff",
  ...alphabet(),
};

async function checks() {
  const { cloudinary } = cloudinaryClient();
  await cloudinary.uploader.upload("public/samples/product-headphones.png", { public_id: publicId, type: "authenticated", overwrite: false });

  console.log("\nHeadlines that can't be drawn are refused");
  const refused = ["Hi 😀", "Привет", "你好", "مرحبا", "x".repeat(HEADLINE_LIMIT + 1), "W".repeat(23)];
  for (const text of refused) report(!checkHeadline(text).ok, `refused: ${text.slice(0, 24)}`);
  const clean = checkHeadline("  Glow,\n  bottled ");
  report(clean.ok && clean.headline === "Glow, bottled", "spaces and line breaks become one line");
  const empty = checkHeadline("  ");
  report(empty.ok && empty.headline === null, "an empty headline removes it");

  console.log("\nHeadlines that can are drawn, without changing the picture's size");
  const plain = await open(downloadUrl({ publicId, shape: "4:5", headline: null }, "plain"));
  await Promise.all(
    Object.entries(HEADLINES).map(async ([name, headline]) => {
      const allowed = checkHeadline(headline);
      const { status, body, headers } = await open(downloadUrl({ publicId, shape: "4:5", headline }, name));
      const size = status === 200 ? jpgSize(body) : (headers.get("x-cld-error") ?? "");
      report(allowed.ok && status === 200 && size === "1024x1280" && !body.equals(plain.body), name, `${status} ${size}, text ${headlineLayout(headline, 1024)?.size} px, band ${headlineLayout(headline, 1024)?.band} px`);
      if (folder && status === 200) await writeFile(join(folder, `${name}.jpg`), body);
    }),
  );

  console.log("\nShapes and downloads");
  const sizes: Record<AspectRatio, string> = { "1:1": "1024x1024", "4:5": "1024x1280", "16:9": "" };
  await Promise.all(
    (["1:1", "4:5"] as const).map(async (shape) => {
      const name = downloadName("Čaj & Đus: spring launch…", { name: "Ad 2", action: "generate" }, shape);
      const { status, body, headers } = await open(downloadUrl({ publicId, shape, headline: "Glow, bottled" }, name));
      report(status === 200 && jpgSize(body) === sizes[shape] && headers.get("content-type") === "image/jpeg", `${shape} downloads as a JPG of the right size, even when the browser takes WebP`, `${status} ${jpgSize(body)}`);
      const saved = headers.get("content-disposition") ?? "";
      report(saved === `attachment; filename="caj-dus-spring-launch-ad-2-${shape.replace(":", "x")}.jpg"`, "with a readable name", saved);
      if (folder) await writeFile(join(folder, `shape-${shape.replace(":", "x")}.jpg`), body);
    }),
  );
  const names = [
    [downloadName("你好", { name: "Ad 1", action: "generate" }, "1:1"), "admuse-ad-1-1x1"],
    [downloadName("A luxury perfume campaign for our newest fragrance", { name: "Ad 3", action: "background" }, "16:9"), "a-luxury-perfume-campaign-for-our-newest-ad-3-background-16x9"],
  ];
  for (const [made, expected] of names) report(made === expected, "file name", made);

  console.log("\nA changed URL is refused");
  const url = previewUrl({ publicId, shape: "4:5", headline: "Glow, bottled" });
  const [good, words, step, unsigned] = await Promise.all(
    [url, url.replace("bottled", "changed"), url.replace("w_1024", "w_1000"), url.replace(/s--[^/]+--\//, "")].map((u) => open(u)),
  );
  report(good!.status === 200, "the signed preview opens", good!.status);
  report([words, step, unsigned].every((r) => r!.status === 401), "other words, another size and no signature don't", [words, step, unsigned].map((r) => r!.status).join());
}

async function main() {
  try {
    await checks();
  } finally {
    const { cloudinary } = cloudinaryClient();
    await cloudinary.api.delete_resources([publicId], { type: "authenticated", resource_type: "image", invalidate: true });
  }
  console.log(failures ? `\n${failures} failed` : "\nAll passed");
  if (failures) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Cloudinary refused a call the script needs.");
  process.exitCode = 1;
});
