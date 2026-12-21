// npm run check:jobs
// Proves ad jobs hold up under races, repeats, other users and crashes (prompts/06-first-real-ads.md).
// It makes no AI images: finished images are small stand-ins it uploads itself. It writes real rows
// for two throwaway users, then deletes exactly those rows and files.

import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { cloudinaryClient } from "../lib/cloudinary/config";
import { claimResult, generationCredits, resultPublicId, type StoredResult } from "../lib/cloudinary/generation";
import { createChatWithPhoto, getAdStates, getChat, getUsage, sendInChat } from "../lib/data/studio";
import { recover, runJob } from "../lib/jobs/run";
import { claim, complete, fail, queueRetry } from "../lib/jobs/transitions";
import { db } from "../prisma/db";

const run = randomBytes(4).toString("hex");
const A = `user_check_${run}_a`;
const B = `user_check_${run}_b`;
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

let failures = 0;
const jobs = new Set<string>();

function report(ok: boolean, label: string, detail: unknown = "") {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label}${detail === "" ? "" : ` (${String(detail)})`}`);
}

/** Puts a stand-in where Cloudinary would leave a generated image: public, at the job's address. */
async function standIn(jobId: string) {
  const { cloudinary } = cloudinaryClient();
  await cloudinary.uploader.upload(PIXEL, { public_id: resultPublicId(jobId), type: "upload", overwrite: false });
}

const fakeResult = (jobId: string): StoredResult => ({
  publicId: resultPublicId(jobId),
  cloudinaryAssetId: `check-${jobId}`,
  width: 1,
  height: 1,
  bytes: 1,
  format: "png",
});

const status = async (id: string) =>
  (await db.orm.public.Generation.where({ id }).select("status", "error", "finishedAt").firstOrThrow());

const five = <T>(work: () => Promise<T>) => Promise.all(Array.from({ length: 5 }, work));

async function send(chatId: string) {
  const sent = await sendInChat(A, chatId, { prompt: "Check jobs", idempotencyKey: randomUUID() });
  if (!sent.ok) throw new Error(sent.error);
  sent.jobIds.forEach((id) => jobs.add(id));
  return sent.jobIds as [string, string];
}

async function retry(failedId: string) {
  const result = await queueRetry(A, failedId);
  if (!result.ok || !result.jobId) throw new Error("The retry wasn't queued.");
  jobs.add(result.jobId);
  return result.jobId;
}

/** Makes a job look like its server stopped long ago. */
const age = (id: string) =>
  db.orm.public.Generation.where({ id }).updateAll({ startedAt: new Date(Date.now() - 10 * 60_000) });

async function checks() {
  const credits = await generationCredits();

  console.log("\nSending");
  const photo = {
    publicId: `check-jobs/${run}`,
    cloudinaryAssetId: `check-jobs-${run}`,
    width: 10,
    height: 10,
    bytes: 100,
    format: "png" as const,
  };
  const first = await createChatWithPhoto(A, photo, { prompt: "Check jobs", idempotencyKey: randomUUID() });
  if (!first.ok) throw new Error(first.error);
  first.jobIds.forEach((id) => jobs.add(id));
  const { chatId } = first;
  const chat = await getChat(A, chatId);
  const ads = chat?.messages.at(-1)?.generation?.ads ?? [];
  report(ads.length === 2 && ads.every((ad) => ad.status === "queued"), "a new chat is saved with 2 waiting ads");
  report(ads.map((ad) => ad.id).join() === first.jobIds.join(), "and they show in the order they were asked for");

  const key = randomUUID();
  const sends = await five(() => sendInChat(A, chatId, { prompt: "Check jobs", idempotencyKey: key }));
  const started = sends.flatMap((s) => (s.ok ? s.jobIds : []));
  started.forEach((id) => jobs.add(id));
  const messages = await db.orm.public.Message.where({ userId: A, idempotencyKey: key }).all();
  report(sends.every((s) => s.ok) && messages.length === 1 && started.length === 2, "five sends at once with one key make one message and 2 jobs", `${messages.length} and ${started.length}`);

  console.log("\nStatus only moves forward, once");
  const [one, two] = first.jobIds as [string, string];
  const claims = await five(() => claim(A, one));
  report(claims.filter(Boolean).length === 1, "five claims at once and one wins");
  const race = await Promise.all([complete(A, one, fakeResult(one)), fail(A, one, "check"), complete(A, one, fakeResult(one))]);
  const settled = await status(one);
  const images = await db.orm.public.Asset.where({ generationId: one }).all();
  report(race.filter(Boolean).length === 1, "complete and fail race and one wins", settled.status);
  report(images.length === (settled.status === "succeeded" ? 1 : 0), "and the image row matches the winner", images.length);
  const late = [await claim(A, one), await fail(A, one, "late"), await complete(A, one, fakeResult(one))];
  report(!late.some(Boolean) && (await status(one)).status === settled.status, "a finished job never changes again");
  report(!(await complete(A, two, fakeResult(two))), "a job that never ran can't be completed");

  console.log("\nSelection");
  const [s1, s2] = await send(chatId);
  report((await getChat(A, chatId))?.selectedAssetId === null, "a new prompt clears the selected ad");
  await Promise.all([claim(A, s1), claim(A, s2)]);
  await complete(A, s1, fakeResult(s1));
  await complete(A, s2, fakeResult(s2));
  const s1Asset = await db.orm.public.Asset.where({ generationId: s1 }).firstOrThrow();
  report((await getChat(A, chatId))?.selectedAssetId === s1Asset.id, "the first ad to finish is selected, and the second doesn't take over");

  console.log("\nRetry");
  await fail(A, two, "check");
  const retries = await five(() => queueRetry(A, two));
  const retryIds = retries.flatMap((r) => (r.ok && r.jobId ? [r.jobId] : []));
  retryIds.forEach((id) => jobs.add(id));
  report(retries.every((r) => r.ok) && retryIds.length === 1, "five retries at once make one job", retryIds.length);
  const place = (await getAdStates(A, (await getChat(A, chatId))?.messages[0]?.id ?? ""))?.map((ad) => ad.id).join();
  report(place === [one, retryIds[0]].join(), "the retry takes the failed ad's place, and the other ad stays");
  report(!(await queueRetry(A, s1)).ok, "a finished ad can't be retried");

  const [lost] = await send(chatId);
  await claim(A, lost);
  await fail(A, lost, "check");
  await standIn(lost);
  const second = await retry(lost);
  await fail(A, second, "check");
  const third = await retry(second);
  await runJob(A, third);
  const adopted = await db.orm.public.Asset.where({ generationId: third }).first();
  report(adopted?.publicId === resultPublicId(third), "a retry uses the image an earlier attempt left, even two attempts back", (await status(third)).status);
  const { cloudName } = cloudinaryClient();
  const plain = await fetch(`https://res.cloudinary.com/${cloudName}/image/authenticated/${resultPublicId(third)}.png`);
  const old = await fetch(`https://res.cloudinary.com/${cloudName}/image/upload/${resultPublicId(lost)}.png?${run}`);
  report(plain.status === 401 && old.status >= 400, "and it is private now", `${plain.status} unsigned, ${old.status} at the old address`);

  console.log("\nThe server stops during a job");
  const [made, missing] = await send(chatId);
  await Promise.all([claim(A, made), claim(A, missing)]);
  await standIn(made);
  await recover(A, made);
  report((await status(made)).status === "running", "a fresh job is left alone");
  await Promise.all([age(made), age(missing)]);
  await Promise.all([recover(A, made), recover(A, made), recover(A, missing)]);
  report((await status(made)).status === "succeeded", "a stuck job whose image exists is completed");
  report((await status(missing)).status === "failed", "a stuck job with no image is failed", (await status(missing)).error);

  const [renamed] = await send(chatId);
  await claim(A, renamed);
  await standIn(renamed);
  await claimResult(renamed);
  await age(renamed);
  await recover(A, renamed);
  report((await status(renamed)).status === "succeeded", "a crash after the image was made private is completed too");

  console.log("\nCloudinary refuses");
  const [refused] = await send(chatId);
  await runJob(A, refused);
  const after = await status(refused);
  report(after.status === "failed" && after.finishedAt !== null, "a refused start fails the ad with a reason", after.error);

  console.log("\nAnother user");
  const messageId = (await getChat(A, chatId))?.messages[0]?.id ?? "";
  report((await getAdStates(A, messageId)) !== null && (await getAdStates(B, messageId)) === null, "B can't read the state of A's ads");
  const theirs = await queueRetry(B, refused);
  report(!theirs.ok && JSON.stringify(theirs) === JSON.stringify(await queueRetry(B, randomUUID())), "B can't retry A's ad, and it looks like an unknown id");
  const intrude = await sendInChat(B, chatId, { prompt: "hi", idempotencyKey: randomUUID() });
  report(!intrude.ok && intrude.error === "not_found", "B can't send in A's chat");
  report(!(await claim(B, missing)) && !(await fail(B, s1, "x")), "B can't move A's jobs");
  report((await db.orm.public.User.where({ id: B }).first()) === null, "and no rows were made for B");

  console.log("\nNothing is charged");
  report((await getUsage(A)).used === 0, "the month's used count is still 0");
  const spent = (await generationCredits()).used - credits.used;
  report(spent === 0, "no Cloudinary image credits were spent", spent);
}

async function cleanUp() {
  const { cloudinary } = cloudinaryClient();
  const ids = [...jobs].map(resultPublicId);
  let left = 0;
  for (const type of ["authenticated", "upload"] as const) {
    if (ids.length === 0) break;
    await cloudinary.api.delete_resources(ids, { type, resource_type: "image", invalidate: true });
    const rest = (await cloudinary.api.resources_by_ids(ids, { type, resource_type: "image" })) as { resources: unknown[] };
    left += rest.resources.length;
  }
  for (const id of [A, B]) await db.orm.public.User.where({ id }).deleteAll();
  const rows = await db.orm.public.Generation.where({ userId: A }).all();
  console.log("\nClean up");
  report(left === 0 && rows.length === 0, "every test file and row is gone");
}

async function main() {
  try {
    await checks();
  } finally {
    await cleanUp();
  }
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  if (failures > 0) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error : "Cloudinary refused a call the script needs.");
    process.exitCode = 1;
  })
  .finally(() => db.close());
