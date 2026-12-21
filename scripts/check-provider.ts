// npm run check:provider
// Proves how Cloudinary Image Generation refuses bad requests (prompts/06-first-real-ads.md).
// A refused start makes nothing, so this spends no credits, and it checks that too.

import "dotenv/config";
import { randomUUID } from "node:crypto";
import { adPrompts, imageRequest } from "../lib/actions/generate";
import { checkTask, claimResult, generationCredits, startGeneration } from "../lib/cloudinary/generation";

let failures = 0;

function report(ok: boolean, label: string, detail: string) {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label} (${detail})`);
}

async function main() {
  const before = await generationCredits();
  const request = imageRequest(adPrompts("A calm studio ad.")[0]);

  const noPhoto = await startGeneration(randomUUID(), "0".repeat(32), request);
  report(noPhoto.state === "refused" && noPhoto.reason === "photo", "a photo that doesn't exist is refused", JSON.stringify(noPhoto));

  const task = await checkTask("not-a-task");
  report(task.state === "gone", "a bad task id is never read as finished", task.state);

  const nothing = await claimResult(randomUUID());
  report(nothing === null, "an address with no image finds nothing", String(nothing));

  const key = process.env.CLOUDINARY_API_SECRET;
  process.env.CLOUDINARY_API_SECRET = "wrong";
  const wrongKey = await startGeneration(randomUUID(), "0".repeat(32), request);
  process.env.CLOUDINARY_API_SECRET = key;
  report(wrongKey.state === "refused", "a wrong API secret is refused", JSON.stringify(wrongKey));

  const after = await generationCredits();
  report(after.used === before.used, "no credits were spent", `${after.used} of ${after.limit} used`);
  console.log(failures ? `\n${failures} failed` : "\nAll passed");
  process.exit(failures ? 1 : 0);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "check failed");
  process.exit(1);
});
