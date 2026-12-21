// npm run check:provider
// Proves how Cloudinary Image Generation refuses bad requests (prompts/06-first-real-ads.md).
// A refused start makes nothing, so this spends no credits, and it checks that too.

import "dotenv/config";
import { randomUUID } from "node:crypto";
import { adPrompts, imageRequest } from "../lib/actions/generate";
import { FILL_STEP } from "../lib/actions/fill";
import { editInstruction } from "../lib/actions/edit";
import { effectUrl, requestEffect } from "../lib/cloudinary/effects";
import { checkTask, claimResult, generationCredits, startGeneration } from "../lib/cloudinary/generation";

let failures = 0;

function report(ok: boolean, label: string, detail: string) {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label} (${detail})`);
}

async function main() {
  const before = await generationCredits();
  const request = imageRequest(adPrompts("A calm studio ad.", 1)[0]);

  const noPhoto = await startGeneration(randomUUID(), ["0".repeat(32)], request);
  report(noPhoto.state === "refused" && noPhoto.reason === "photo", "a photo that doesn't exist is refused", JSON.stringify(noPhoto));

  const task = await checkTask("not-a-task");
  report(task.state === "gone", "a bad task id is never read as finished", task.state);

  const nothing = await claimResult(randomUUID());
  report(nothing === null, "an address with no image finds nothing", String(nothing));

  // Hostile words must stay inside the prompt: one effect, then the format, then the image.
  const missing = `generations/${randomUUID()}`;
  const hostile = ["the cup;multiple_true/e_blur:2000,w_10/(a:b)", "Кружка, l'été d'or", "remove 50% $x_y | #1 ?", "a/../../b\\c"];
  for (const text of hostile) {
    for (const action of ["background", "remove"] as const) {
      const path = new URL(effectUrl(missing, `e_${editInstruction(action, text)}`)).pathname.split("/authenticated/")[1] ?? "";
      const safe = /^s--[\w-]{8}--\/e_gen_(remove:prompt_\(?[\w%';-]+\)?;multiple_true;remove-shadow_true|background_replace:prompt_[\w%'-]+;seed_\d+)\/f_png\/v1\/generations\/[\w-]+$/.test(path);
      report(safe && path.split("multiple_").length <= 2 && !/e_blur|w_10/.test(path), `${action}: ${JSON.stringify(text)} stays inside the prompt`, path.split("/")[1] ?? "");
    }
  }
  report(editInstruction("remove", " ,;/ ") === null, "removing nothing but punctuation asks for text", "null");

  // 404 and not 401: Cloudinary accepted our signature and found no image.
  const noSource = await requestEffect(effectUrl(missing, `e_${editInstruction("remove", "the cup, l'été")}`));
  report(noSource.state === "refused" && noSource.reason === "photo", "an effect on a missing image is refused", JSON.stringify(noSource));
  const changed = await requestEffect(effectUrl(missing, "e_gen_remove:prompt_cup").replace("prompt_cup", "prompt_lid"));
  report(changed.state === "refused" && changed.reason === "other", "an effect URL with changed words is refused", JSON.stringify(changed));

  // The same for the 16:9 fill.
  const noFill = await requestEffect(effectUrl(missing, FILL_STEP));
  report(noFill.state === "refused" && noFill.reason === "photo", "a 16:9 fill of a missing image is refused", JSON.stringify(noFill));

  const key = process.env.CLOUDINARY_API_SECRET;
  process.env.CLOUDINARY_API_SECRET = "wrong";
  const wrongKey = await startGeneration(randomUUID(), ["0".repeat(32)], request);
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
