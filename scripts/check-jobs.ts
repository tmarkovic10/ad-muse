// npm run check:jobs
// Proves ad jobs and edits hold up under races, repeats, other users and crashes
// (prompts/06-first-real-ads.md, prompts/07-edit-ads.md), and that a team shares its chats and nobody else
// sees them (prompts/08-teams.md). Also headlines and the one 16:9 fill (prompts/09-headline-resize-download.md),
// the one pool of generations a team shares (prompts/10-pricing.md), and that every plan is charged once,
// never over its limit, and refunded once (prompts/11-billing.md).
// It makes no AI images: finished images are small stand-ins it uploads itself. It writes real rows
// for throwaway users and a team, then deletes exactly those rows and files.

import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { cloudinaryClient } from "../lib/cloudinary/config";
import { claimResult, generationCredits, resultPublicId, type StoredResult } from "../lib/cloudinary/generation";
import { storeEffect } from "../lib/cloudinary/effects";
import { signedImageUrl } from "../lib/cloudinary/urls";
import { createChatWithPhoto, editInChat, getAdImage, getAdStates, getChat, getFillState, getUsage, listChats, saveHeadline, selectAsset, sendInChat } from "../lib/data/studio";
import type { EditInput, Member } from "../lib/data/types";
import { recover, runJob } from "../lib/jobs/run";
import { claim, complete, fail, queueFill, queueRetry } from "../lib/jobs/transitions";
import { FREE_HISTORY_DAYS, PLANS, type PlanKey } from "../lib/plans";
import { db } from "../prisma/db";

const run = randomBytes(4).toString("hex");
const personal = (name: string, plan: PlanKey = "pro"): Member => ({ userId: `user_check_${run}_${name}`, workspaceId: `user_check_${run}_${name}`, plan });
const A = personal("a");
const B = personal("b");
/** A and C are in one team. Each is only in it while it is open in their session. */
const TEAM = `org_check_${run}_t`;
const inTeam = (caller: Member): Member => ({ userId: caller.userId, workspaceId: TEAM, plan: "team" });
const C = personal("c");
/** For the plans' own checks. D is on Free, and UNPAID is a team without a subscription that A is in. */
const D = personal("d", "free");
const UNPAID: Member = { userId: A.userId, workspaceId: `org_check_${run}_u`, plan: "unpaid" };
const WORKSPACES = [A.workspaceId, B.workspaceId, C.workspaceId, D.workspaceId, TEAM, UNPAID.workspaceId];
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

/** A chat the plan shows, or null. */
async function openChat(caller: Member, chatId: string) {
  const chat = await getChat(caller, chatId);
  return chat === "older" ? null : chat;
}

const used = async ({ workspaceId }: Member) => (await db.orm.public.UsageMonth.where({ workspaceId }).select("used").first())?.used ?? 0;
/** What the counter should say: the cost of every job that didn't fail. */
const owed = async ({ workspaceId }: Member) =>
  (await db.orm.public.Generation.where({ workspaceId }).all()).filter((j) => j.status !== "failed").reduce((sum, j) => sum + j.cost, 0);

const five = <T>(work: () => Promise<T>) => Promise.all(Array.from({ length: 5 }, work));

async function send(chatId: string) {
  const sent = await sendInChat(A, chatId, { prompt: "Check jobs", concepts: 2, idempotencyKey: randomUUID() });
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

/** Asks for one edit and returns its waiting job. */
async function edit(chatId: string, sourceAssetId: string, input: Partial<EditInput> = {}) {
  const sent = await editInChat(A, chatId, { action: "edit", prompt: "Darker", idempotencyKey: randomUUID(), sourceAssetId, ...input });
  if (!sent.ok || !sent.jobIds[0]) throw new Error("The edit wasn't queued.");
  jobs.add(sent.jobIds[0]);
  return sent.jobIds[0];
}

/** Finishes a waiting job with a pretend image, and returns that image's row. */
async function finish(jobId: string) {
  await claim(A, jobId);
  await complete(A, jobId, fakeResult(jobId));
  return db.orm.public.Asset.where({ generationId: jobId }).firstOrThrow();
}

/** Makes a job look like its server stopped long ago. */
const age = (id: string) =>
  db.orm.public.Generation.where({ id }).updateAll({ startedAt: new Date(Date.now() - 10 * 60_000) });

/** A new chat, with a photo that only exists in the database. */
async function newChat(name: string, caller = A) {
  const photo = {
    publicId: `check-jobs/${run}-${name}`,
    cloudinaryAssetId: `check-jobs-${run}-${name}`,
    width: 10,
    height: 10,
    bytes: 100,
    format: "png" as const,
  };
  const chat = await createChatWithPhoto(caller, photo, { prompt: "Check jobs", concepts: 2, idempotencyKey: randomUUID() });
  if (!chat.ok) throw new Error(chat.error);
  chat.jobIds.forEach((id) => jobs.add(id));
  return chat;
}

async function adChecks() {
  console.log("\nSending");
  const first = await newChat("1");
  const { chatId } = first;
  const chat = await openChat(A, chatId);
  const ads = chat?.messages.at(-1)?.generation?.ads ?? [];
  report(ads.length === 2 && ads.every((ad) => ad.status === "queued"), "a new chat is saved with 2 waiting ads");
  report(ads.map((ad) => ad.id).join() === first.jobIds.join(), "and they show in the order they were asked for");

  const key = randomUUID();
  const sends = await five(() => sendInChat(A, chatId, { prompt: "Check jobs", concepts: 2, idempotencyKey: key }));
  const started = sends.flatMap((s) => (s.ok ? s.jobIds : []));
  started.forEach((id) => jobs.add(id));
  const messages = await db.orm.public.Message.where({ workspaceId: A.workspaceId, idempotencyKey: key }).all();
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
  report((await openChat(A, chatId))?.selectedAssetId === null, "a new prompt clears the selected ad");
  await Promise.all([claim(A, s1), claim(A, s2)]);
  await complete(A, s1, fakeResult(s1));
  await complete(A, s2, fakeResult(s2));
  const s1Asset = await db.orm.public.Asset.where({ generationId: s1 }).firstOrThrow();
  report((await openChat(A, chatId))?.selectedAssetId === s1Asset.id, "the first ad to finish is selected, and the second doesn't take over");

  console.log("\nRetry");
  await fail(A, two, "check");
  const retries = await five(() => queueRetry(A, two));
  const retryIds = retries.flatMap((r) => (r.ok && r.jobId ? [r.jobId] : []));
  retryIds.forEach((id) => jobs.add(id));
  report(retries.every((r) => r.ok) && retryIds.length === 1, "five retries at once make one job", retryIds.length);
  const place = (await getAdStates(A, (await openChat(A, chatId))?.messages[0]?.id ?? ""))?.map((ad) => ad.id).join();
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
  const messageId = (await openChat(A, chatId))?.messages[0]?.id ?? "";
  report((await getAdStates(A, messageId)) !== null && (await getAdStates(B, messageId)) === null, "B can't read the state of A's ads");
  const theirs = await queueRetry(B, refused);
  report(!theirs.ok && JSON.stringify(theirs) === JSON.stringify(await queueRetry(B, randomUUID())), "B can't retry A's ad, and it looks like an unknown id");
  const intrude = await sendInChat(B, chatId, { prompt: "hi", concepts: 2, idempotencyKey: randomUUID() });
  report(!intrude.ok && intrude.error === "not_found", "B can't send in A's chat");
  report(!(await claim(B, missing)) && !(await fail(B, s1, "x")), "B can't move A's jobs");
  report((await db.orm.public.User.where({ id: B.userId }).first()) === null, "and no rows were made for B");
}

async function versionChecks() {
  console.log("\nVersions");
  const { chatId } = await newChat("3");
  const selection = async () => (await openChat(A, chatId))?.selectedAssetId;
  const [baseJob] = await send(chatId);
  const base = await finish(baseJob);
  const b = await finish(await edit(chatId, base.id));
  report((await selection()) === b.id, "a finished edit is selected");
  report((await selectAsset(A, chatId, base.id)) && (await selection()) === base.id, "going back selects the original, and it is saved");
  const c = await finish(await edit(chatId, base.id, { action: "background", prompt: "" }));
  const d = await finish(await edit(chatId, c.id, { action: "remove", prompt: "the cup" }));
  report(b.parentId === base.id && c.parentId === base.id && d.parentId === c.id, "each version is linked to the one it came from, and one ad can have two");
  const baseNow = await db.orm.public.Asset.where({ id: base.id }).firstOrThrow();
  report(JSON.stringify(baseNow) === JSON.stringify(base), "the original's row never changed");
  const family = (await openChat(A, chatId))?.messages.flatMap((m) => m.generation?.ads ?? []).filter((ad) => ad.originalId === base.id);
  report(family?.map((ad) => ad.asset?.id).join() === [base.id, b.id, c.id, d.id].join(), "the versions of one ad are found together, oldest first", family?.length);

  const e = await edit(chatId, base.id);
  report((await selection()) === base.id, "the source stays selected while its edit runs");
  await selectAsset(A, chatId, c.id);
  await finish(e);
  report((await selection()) === c.id, "picking another version during an edit keeps the pick");
  const twins = [await edit(chatId, base.id), await edit(chatId, base.id)];
  await Promise.all(twins.map((id) => claim(A, id)));
  const both = await Promise.all(twins.map((id) => complete(A, id, fakeResult(id))));
  const twinIds = (await db.orm.public.Asset.where((a) => a.generationId.in(twins)).all()).map((a) => a.id);
  report(both.every(Boolean) && twinIds.includes((await selection()) ?? ""), "two edits finishing together both stay, and one is selected");

  const editKey = randomUUID();
  const editSends = await five(() => editInChat(A, chatId, { action: "background", prompt: "a beach", sourceAssetId: base.id, idempotencyKey: editKey }));
  const editJobs = editSends.flatMap((s) => (s.ok ? s.jobIds : []));
  editJobs.forEach((id) => jobs.add(id));
  report(editSends.every((s) => s.ok) && editJobs.length === 1, "five sends of one edit make one job", editJobs.length);

  const [scene] = editJobs as [string];
  await runJob(A, scene);
  const sceneNow = await status(scene);
  report(sceneNow.status === "failed" && (await selection()) === base.id, "a refused edit fails with a reason and keeps the source selected", sceneNow.error);
  const [failedRow, retryRow] = [scene, await retry(scene)].map((id) => db.orm.public.Generation.where({ id }).firstOrThrow());
  const [was, now] = [await failedRow!, await retryRow!];
  report(was.prompt === now.prompt && was.action === now.action && was.sourceAssetId === now.sourceAssetId, "a retry asks for exactly the same edit", now.prompt);

  const lostEdit = await edit(chatId, base.id, { action: "remove", prompt: "the cup" });
  await claim(A, lostEdit);
  const image = randomUUID();
  jobs.add(image);
  await standIn(image);
  await claimResult(image);
  // A plain signed URL of a stand-in takes the effect's place, so no AI runs.
  await storeEffect(signedImageUrl(resultPublicId(image), "full"), lostEdit);
  await storeEffect(signedImageUrl(resultPublicId(image), "full"), lostEdit);
  await age(lostEdit);
  await recover(A, lostEdit);
  report((await db.orm.public.Asset.where({ generationId: lostEdit }).first())?.parentId === base.id, "storing an effect twice keeps one image, and a crash after it is completed");

  const nothing = await editInChat(A, chatId, { action: "remove", prompt: " ,; ", sourceAssetId: base.id, idempotencyKey: randomUUID() });
  report(!nothing.ok && nothing.error === "nothing_to_remove", "removing nothing is refused");
  const uploadId = (await db.orm.public.Asset.where({ workspaceId: A.workspaceId, kind: "upload" }).firstOrThrow()).id;
  const other = await newChat("2");
  const count = async () => (await db.orm.public.Message.where({ workspaceId: A.workspaceId }).all()).length;
  const before = await count();
  const attempt = (user: Member, chat: string, source: string) =>
    editInChat(user, chat, { action: "edit", prompt: "x", sourceAssetId: source, idempotencyKey: randomUUID() });
  const refusals = await Promise.all([attempt(A, chatId, uploadId), attempt(A, other.chatId, base.id), attempt(B, chatId, base.id), attempt(A, chatId, randomUUID())]);
  report(refusals.every((x) => !x.ok && x.error === "ad_not_found") && (await count()) === before, "a photo, another chat's ad, another user's ad and an unknown id are all refused the same way, and nothing is saved");
  const picks = await Promise.all([selectAsset(A, chatId, uploadId), selectAsset(A, other.chatId, base.id), selectAsset(B, chatId, base.id), selectAsset(A, chatId, "x")]);
  report(!picks.some(Boolean), "and none of them can be selected");
  report(!(await queueRetry(B, scene)).ok, "B can't retry A's edit");
}

async function teamChecks() {
  console.log("\nA team's chat");
  const [aTeam, cTeam] = [inTeam(A), inTeam(C)];
  const mine = await newChat("4");
  const { chatId, jobIds } = await newChat("5", aTeam);
  const chat = await db.orm.public.Chat.where({ id: chatId }).firstOrThrow();
  report(chat.workspaceId === TEAM && chat.userId === A.userId, "a chat made with the team open is the team's, made by A");
  const lists = await Promise.all([aTeam, cTeam, A, B, C].map(listChats));
  const ids = lists.map(({ chats }) => chats.map((c) => c.id).join());
  report(ids.join("|") === [chatId, chatId, mine.chatId, "", ""].join("|"), "it is listed for both members in the team, and in nobody's personal account");

  const continued = await sendInChat(cTeam, chatId, { prompt: "From C", concepts: 2, idempotencyKey: randomUUID() });
  if (!continued.ok) throw new Error(continued.error);
  continued.jobIds.forEach((id) => jobs.add(id));
  const sent = await db.orm.public.Message.where({ chatId }).orderBy((m) => m.createdAt.asc()).all();
  report(sent.map((m) => `${m.userId} ${m.workspaceId}`).join() === [`${A.userId} ${TEAM}`, `${C.userId} ${TEAM}`].join(), "C continues it, and each prompt keeps who sent it");
  const senders = (await openChat(aTeam, chatId))?.messages.filter((m) => m.role === "user").map((m) => m.authorId);
  report(senders?.join() === [A.userId, C.userId].join(), "and the chat says so");

  console.log("\nTeammates share jobs, versions and retries");
  const [one, two] = jobIds as [string, string];
  await claim(cTeam, one);
  await complete(cTeam, one, fakeResult(one));
  const ad = await db.orm.public.Asset.where({ generationId: one }).firstOrThrow();
  report(ad.workspaceId === TEAM && ad.userId === A.userId, "an ad A asked for stays A's work, whoever's request finishes it");
  report((await selectAsset(cTeam, chatId, ad.id)) && (await openChat(aTeam, chatId))?.selectedAssetId === ad.id, "C's pick shows for A");
  const edited = await editInChat(cTeam, chatId, { action: "edit", prompt: "Darker", sourceAssetId: ad.id, idempotencyKey: randomUUID() });
  report(edited.ok, "C can edit A's ad");
  if (edited.ok) edited.jobIds.forEach((id) => jobs.add(id));
  await fail(aTeam, two, "check");
  const retries = await Promise.all(Array.from({ length: 10 }, (_, i) => queueRetry(i % 2 ? aTeam : cTeam, two)));
  const made = retries.flatMap((r) => (r.ok && r.jobId ? [r.jobId] : []));
  made.forEach((id) => jobs.add(id));
  report(retries.every((r) => r.ok) && made.length === 1, "A and C retry one failed ad ten times at once and one job is made", made.length);

  console.log("\nOutside the team");
  const messageId = sent[0]!.id;
  // A failed ad, so a retry is refused for who asks and not for its state.
  const spare = continued.jobIds[0]!;
  await fail(cTeam, spare, "check");
  const before = (await db.orm.public.Generation.where({ chatId }).all()).length;
  for (const [name, caller] of [["A with personal open", A], ["C with personal open", C], ["an outsider", B]] as const) {
    const key = () => randomUUID();
    const [real, unknown] = await Promise.all(
      ([[chatId, messageId, ad.id, spare], [key(), key(), key(), key()]] as const).map(async ([c, m, a, j]) => [
        await openChat(caller, c),
        await getAdStates(caller, m),
        await sendInChat(caller, c, { prompt: "x", concepts: 2, idempotencyKey: key() }),
        await editInChat(caller, c, { action: "edit", prompt: "x", sourceAssetId: a, idempotencyKey: key() }),
        await selectAsset(caller, c, a),
        await queueRetry(caller, j),
        await claim(caller, continued.jobIds[1]!),
      ]),
    );
    const refusedAll = real?.every((r) => r === null || r === false || (typeof r === "object" && "ok" in r && !r.ok));
    report(Boolean(refusedAll) && JSON.stringify(real) === JSON.stringify(unknown), `${name} can't read, poll, send, edit, select, retry or run in it, and it looks like an unknown id`);
  }
  report((await openChat(aTeam, mine.chatId)) === null, "A's personal chat isn't found with the team open");
  report((await db.orm.public.Generation.where({ chatId }).all()).length === before, "and nothing was written");

  console.log("\nUsage");
  const months = await db.orm.public.UsageMonth.where((m) => m.workspaceId.in([TEAM, A.workspaceId, C.workspaceId])).all();
  report(months.map((m) => m.workspaceId).sort().join() === [TEAM, A.workspaceId].sort().join(), "the team and A's personal account have their own counters, and C's has none");

  await poolChecks(chatId, ad.id);
}

/** A team's members spend one pool. Nothing here runs a job, so nothing real is spent. */
async function poolChecks(chatId: string, adId: string) {
  console.log("\nOne pool for the team");
  const [aTeam, cTeam] = [inTeam(A), inTeam(C)];
  const pool = db.orm.public.UsageMonth.where({ workspaceId: TEAM });
  const setUsed = (n: number) => pool.updateAll({ used: n });
  const counts = async () =>
    [(await db.orm.public.Generation.where({ workspaceId: TEAM }).all()).length, (await db.orm.public.Message.where({ workspaceId: TEAM }).all()).length].join();
  const keep = (ids: string[]) => ids.forEach((id) => jobs.add(id));
  const editAs = (caller: Member, idempotencyKey: string = randomUUID()) =>
    editInChat(caller, chatId, { action: "edit", prompt: "Darker", sourceAssetId: adId, idempotencyKey });
  const promptAs = (caller: Member) => sendInChat(caller, chatId, { prompt: "Check jobs", concepts: 2, idempotencyKey: randomUUID() });

  report((await used(aTeam)) === (await owed(aTeam)) && (await used(aTeam)) > 0, "used is the cost of every job that didn't fail", `${await used(aTeam)} and ${await owed(aTeam)}`);
  const [seenByA, seenByC] = [await getUsage(aTeam), await getUsage(cTeam)];
  report(JSON.stringify(seenByA) === JSON.stringify(seenByC) && seenByA.limit === 600 && seenByA.plan === "team", "both members see the same count of 600", `${seenByA.used} of ${seenByA.limit}`);

  await setUsed(599);
  const race = await Promise.all([editAs(aTeam), editAs(cTeam), editAs(aTeam), editAs(cTeam)]);
  race.forEach((r) => r.ok && keep(r.jobIds));
  const won = race.flatMap((r) => (r.ok ? r.jobIds : []));
  report(won.length === 1 && (await used(aTeam)) === 600 && race.every((r) => r.ok || r.error === "limit_reached"), "with 1 left, four edits by two members at once start one", `${won.length} started, ${await used(aTeam)} used`);

  await setUsed(599);
  const before = await counts();
  const [short, shortChat] = [await promptAs(cTeam), await newChat("7", aTeam).catch((error: Error) => error.message)];
  report(!short.ok && short.error === "limit_reached" && shortChat === "limit_reached" && (await counts()) === before && (await used(aTeam)) === 599, "with 1 left, a prompt for 2 ads saves nothing and takes nothing");

  await setUsed(100);
  const key = randomUUID();
  const repeats = await five(() => editAs(aTeam, key));
  repeats.forEach((r) => r.ok && keep(r.jobIds));
  report(repeats.every((r) => r.ok) && (await used(aTeam)) === 101, "five sends of one edit are charged once", await used(aTeam));
  const [job] = repeats.flatMap((r) => (r.ok ? r.jobIds : [])) as [string];
  const fails = await five(() => fail(cTeam, job, "check"));
  report(fails.filter(Boolean).length === 1 && (await used(aTeam)) === 100, "five failures of it at once give it back once", await used(aTeam));
  const retries = await Promise.all([aTeam, cTeam, aTeam, cTeam].map((caller) => queueRetry(caller, job)));
  keep(retries.flatMap((r) => (r.ok && r.jobId ? [r.jobId] : [])));
  report(retries.every((r) => r.ok) && (await used(aTeam)) === 101, "four retries at once are charged once", await used(aTeam));
  const fills = await Promise.all([aTeam, cTeam, aTeam, cTeam].map((caller) => queueFill(caller, adId)));
  keep(fills.flatMap((r) => (r.ok && r.jobId ? [r.jobId] : [])));
  report(fills.every((r) => r.ok) && (await used(aTeam)) === 102, "four presses of 16:9 at once are charged once", await used(aTeam));

  const sent = await promptAs(aTeam);
  if (!sent.ok) throw new Error(sent.error);
  keep(sent.jobIds);
  const [first, second] = sent.jobIds as [string, string];
  await fail(aTeam, first, "check");
  await setUsed(600);
  const full = [await queueRetry(cTeam, first), await promptAs(aTeam)];
  report(full.every((r) => !r.ok && r.error === "limit_reached") && (await used(aTeam)) === 600, "at 600 a retry and a prompt are refused");
  await fail(aTeam, second, "check");
  report((await used(aTeam)) === 599, "a failure at the limit frees one again", await used(aTeam));

  report((await used(A)) === (await owed(A)), "A's personal account has its own count", await used(A));
}

/** The newest state of one ad in its chat. */
async function shown(chatId: string, assetId: string, caller = A) {
  const ads = (await openChat(caller, chatId))?.messages.flatMap((m) => m.generation?.ads ?? []);
  return ads?.find((ad) => ad.asset?.id === assetId);
}

async function extend(assetId: string) {
  const result = await queueFill(A, assetId);
  if (!result.ok || !result.jobId) throw new Error("The fill wasn't queued.");
  jobs.add(result.jobId);
  return result.jobId;
}

async function fillChecks() {
  console.log("\nHeadlines");
  const { chatId } = await newChat("6");
  const [job, job2, job3] = [...(await send(chatId)), (await send(chatId))[0]] as [string, string, string];
  const [ad, ad2, ad3] = [await finish(job), await finish(job2), await finish(job3)];
  await selectAsset(A, chatId, ad.id);
  const plain = await shown(chatId, ad.id);
  report((await saveHeadline(A, ad.id, "Glow, bottled")) && (await shown(chatId, ad.id))?.headline === "Glow, bottled", "a headline is saved on the ad");
  const drawn = await shown(chatId, ad.id);
  const urls = (["1:1", "4:5"] as const).flatMap((shape) => Object.values(drawn?.pictures?.[shape] ?? {}));
  report(urls.length === 4 && urls.every((url) => url.includes("Glow%252C%2520bottled")), "every crop and its download draw it");
  report(drawn?.asset?.url === plain?.asset?.url && (await db.orm.public.Asset.where({ parentId: ad.id }).all()).length === 0, "and no image was made or changed");
  const version = await finish(await edit(chatId, ad.id));
  report(version.headline === "Glow, bottled", "a new version keeps it");
  await saveHeadline(A, version.id, null);
  report((await shown(chatId, version.id))?.headline === null && (await shown(chatId, ad.id))?.headline === "Glow, bottled", "removing it from the version leaves the original's");
  await selectAsset(A, chatId, ad.id);

  console.log("\nThe 16:9 fill runs once");
  report(drawn?.pictures?.["16:9"] === null && drawn.fill === null, "an ad starts without one");
  const presses = await five(() => queueFill(A, ad.id));
  const started = presses.flatMap((p) => (p.ok && p.jobId ? [p.jobId] : []));
  started.forEach((id) => jobs.add(id));
  report(presses.every((p) => p.ok) && started.length === 1, "five presses at once make one job", started.length);
  const [fillJob] = started as [string];
  report((await shown(chatId, ad.id))?.fill?.status === "queued" && (await getFillState(A, fillJob))?.status === "queued", "the ad and the poll show it waiting");
  const fillAsset = await finish(fillJob);
  const done = await shown(chatId, ad.id);
  report(fillAsset.parentId === ad.id && fillAsset.headline === null, "its image belongs to the ad, with no headline of its own");
  report((await openChat(A, chatId))?.selectedAssetId === ad.id, "and the ad stays selected");
  const wide = done?.pictures?.["16:9"]?.previewUrl ?? "";
  report(wide.includes(resultPublicId(fillJob)) && wide.includes("Glow%252C%2520bottled") && !wide.includes("gen_fill"), "16:9 shows the stored image with the headline, and asks for no AI");
  const again = await five(() => queueFill(A, ad.id));
  report(again.every((p) => p.ok && p.jobId === null), "pressing after it is done starts nothing");
  const count = async (sourceAssetId: string) => (await db.orm.public.Generation.where({ sourceAssetId, action: "fill" }).all()).length;
  report((await count(ad.id)) === 1, "one ad, one fill", await count(ad.id));
  report((await shown(chatId, version.id))?.fill === null, "a version has its own, not made yet");

  console.log("\nA fill is not an ad");
  const asAd = [
    await selectAsset(A, chatId, fillAsset.id),
    await saveHeadline(A, fillAsset.id, "x"),
    (await getAdImage(A, fillAsset.id)) !== null,
    (await queueFill(A, fillAsset.id)).ok,
    (await editInChat(A, chatId, { action: "edit", prompt: "x", sourceAssetId: fillAsset.id, idempotencyKey: randomUUID() })).ok,
  ];
  report(!asAd.some(Boolean), "it can't be selected, given a headline, extended or edited");

  console.log("\nFailures and crashes");
  const lost = await extend(ad2.id);
  await runJob(A, lost);
  const failed = (await shown(chatId, ad2.id))?.fill;
  report(failed?.status === "failed" && Boolean(failed.error), "a refused fill fails with a reason", failed?.error);
  await standIn(lost);
  const retries = await five(() => queueFill(A, ad2.id));
  const retried = retries.flatMap((p) => (p.ok && p.jobId ? [p.jobId] : []));
  retried.forEach((id) => jobs.add(id));
  report(retries.every((p) => p.ok) && retried.length === 1, "trying again five times at once makes one new job", retried.length);
  await runJob(A, retried[0]!);
  report((await shown(chatId, ad2.id))?.fill?.status === "succeeded", "and it uses the image the failed one left");
  const [stuck, gone] = [await extend(ad3.id), await extend(version.id)];
  await Promise.all([claim(A, stuck), claim(A, gone)]);
  await standIn(stuck);
  await Promise.all([age(stuck), age(gone)]);
  await Promise.all([recover(A, stuck), recover(A, stuck), recover(A, gone)]);
  report((await status(stuck)).status === "succeeded" && (await shown(chatId, ad3.id))?.pictures?.["16:9"] !== null, "a crash after the image was made is completed");
  report((await status(gone)).status === "failed", "a crash before it is failed, and can be tried again", (await status(gone)).error);

  console.log("\nOther accounts");
  const rows = async () => (await db.orm.public.Generation.where({ chatId }).all()).length;
  const before = await rows();
  const uploadId = (await db.orm.public.Asset.where({ chatId, kind: "upload" }).firstOrThrow()).id;
  for (const [name, caller, target] of [["B", B, ad3.id], ["A with the team open", inTeam(A), ad3.id], ["A, on a product photo,", A, uploadId]] as const) {
    const tried = [await saveHeadline(caller, target, "x"), await getAdImage(caller, target), (await queueFill(caller, target)).ok, caller === A ? null : await getFillState(caller, fillJob)];
    report(!tried.some(Boolean), `${name} can't set a headline, extend or poll`);
  }
  report((await rows()) === before && (await shown(chatId, ad3.id))?.headline === null, "and nothing was written");
}

/** One plan's limit under repeats, races, failures and a plan change. */
async function planChecks(member: Member) {
  const { generations: limit, variations } = PLANS[member.plan];
  console.log(`\n${PLANS[member.plan].name}: ${limit} a month`);
  const { workspaceId } = member;
  const setUsed = (n: number) => db.orm.public.UsageMonth.where({ workspaceId }).updateAll({ used: n });
  const keep = (ids: (string | null)[]) => ids.forEach((id) => id && jobs.add(id));
  const { chatId, jobIds } = await newChat(`plan-${member.plan}`, member);
  report((await used(member)) === 2 && (await owed(member)) === 2, "a new chat with 2 ads takes 2");
  const [made, lost] = jobIds as [string, string];
  await claim(member, made);
  await complete(member, made, fakeResult(made));
  const { id: adId } = await db.orm.public.Asset.where({ generationId: made }).firstOrThrow();
  report((await used(member)) === 2, "an ad that is made stays paid for");
  const prompt = (concepts: number, idempotencyKey: string = randomUUID(), caller = member) => sendInChat(caller, chatId, { prompt: "Check jobs", concepts, idempotencyKey });
  const editAd = (idempotencyKey: string = randomUUID()) =>
    editInChat(member, chatId, { action: "edit", prompt: "Darker", sourceAssetId: adId, idempotencyKey });
  const rows = async () =>
    [(await db.orm.public.Generation.where({ workspaceId }).all()).length, (await db.orm.public.Message.where({ workspaceId }).all()).length].join();

  await setUsed(limit - 1);
  const race = await five(() => editAd());
  race.forEach((r) => r.ok && keep(r.jobIds));
  report(race.filter((r) => r.ok).length === 1 && race.every((r) => r.ok || r.error === "limit_reached") && (await used(member)) === limit, "with 1 left, five different edits at once start one", `${await used(member)} of ${limit}`);
  const full = [await prompt(2), await queueFill(member, adId), await editAd()];
  report(full.every((r) => !r.ok && r.error === "limit_reached") && (await used(member)) === limit, "at the limit a prompt, a 16:9 and an edit are refused");

  await setUsed(limit - variations + 1);
  const before = await rows();
  const short = await prompt(variations);
  report(!short.ok && short.error === "limit_reached" && (await rows()) === before && (await used(member)) === limit - variations + 1, `with ${variations - 1} left, a prompt for ${variations} saves nothing and takes nothing`);
  const greedy = await prompt(variations + 1);
  report(!greedy.ok && greedy.error === "too_many_concepts" && (await rows()) === before, `${variations + 1} ads in one prompt are refused`);

  await setUsed(0);
  const [key, editKey] = [randomUUID(), randomUUID()];
  const sends = await five(() => prompt(variations, key));
  sends.forEach((r) => r.ok && keep(r.jobIds));
  report(sends.every((r) => r.ok) && (await used(member)) === variations, `five sends of one prompt for ${variations} are charged once`, await used(member));
  await setUsed(limit - 1);
  const edits = await five(() => editAd(editKey));
  edits.forEach((r) => r.ok && keep(r.jobIds));
  report(edits.every((r) => r.ok) && (await used(member)) === limit, "five sends of one edit with 1 left all succeed, and are charged once");

  await setUsed(5);
  const fails = await five(() => fail(member, lost, "check"));
  report(fails.filter(Boolean).length === 1 && (await used(member)) === 4, "five failures of one ad at once give it back once");
  const retries = await five(() => queueRetry(member, lost));
  keep(retries.map((r) => (r.ok ? r.jobId : null)));
  report(retries.every((r) => r.ok) && (await used(member)) === 5, "five retries at once are charged once");
  const fills = await five(() => queueFill(member, adId));
  const fill = fills.flatMap((r) => (r.ok && r.jobId ? [r.jobId] : []));
  keep(fill);
  report(fills.every((r) => r.ok) && fill.length === 1 && (await used(member)) === 6, "five presses of 16:9 at once are charged once");
  const moved: Member = { ...member, plan: member.plan === "team" ? "unpaid" : "free" };
  await fail(moved, fill[0]!, "check");
  report((await used(member)) === 5, "a failure after the plan ended still gives it back");
}

async function creditChecks() {
  await planChecks(D);
  await planChecks(A);
  await planChecks(inTeam(A));

  console.log("\nA lower plan after spending more");
  await db.orm.public.UsageMonth.where({ workspaceId: A.workspaceId }).updateAll({ used: 50 });
  const lower = await getUsage({ ...A, plan: "free" });
  report(lower.used === 50 && lower.left === 0, "it shows 0 left, not less");

  console.log("\nA team that hasn't paid");
  const usage = await getUsage(UNPAID);
  report(usage.limit === 0 && usage.left === 0, "it has 0 generations, though A has Pro themselves");
  const started = await newChat("unpaid", UNPAID).catch((error: Error) => error.message);
  report(started === "limit_reached" && (await listChats(UNPAID)).chats.length === 0, "it can't start a chat");
  // The team from above, once its plan has ended.
  const ended: Member = { ...inTeam(C), plan: "unpaid" };
  const [teamChat] = (await listChats(ended)).chats;
  const ad = await db.orm.public.Asset.where({ workspaceId: TEAM, kind: "result" }).firstOrThrow();
  const failedJob = (await db.orm.public.Generation.where({ workspaceId: TEAM, status: "queued" }).where((j) => j.messageId.isNotNull()).firstOrThrow()).id;
  await fail(ended, failedJob, "check");
  await db.orm.public.UsageMonth.where({ workspaceId: TEAM }).updateAll({ used: 0 });
  const tried = [
    await sendInChat(ended, teamChat!.id, { prompt: "Check jobs", concepts: 2, idempotencyKey: randomUUID() }),
    await editInChat(ended, teamChat!.id, { action: "background", prompt: "", sourceAssetId: ad.id, idempotencyKey: randomUUID() }),
    await queueRetry(ended, failedJob),
    await queueFill(ended, ad.id),
  ];
  report(tried.every((r) => !r.ok && r.error === "limit_reached") && (await used(ended)) === 0, "a prompt, an edit, a retry and a 16:9 are refused after the plan ends, and nothing is taken");

  console.log("\nChat history");
  const { chatId } = await newChat("old");
  const { id: photoId } = await db.orm.public.Asset.where({ chatId }).firstOrThrow();
  const [first, second] = await send(chatId);
  const oldAd = await finish(first);
  await fail(A, second, "check");
  const day = 24 * 60 * 60 * 1000;
  const lastActive = (days: number) => db.orm.public.Chat.where({ id: chatId }).updateAll({ updatedAt: new Date(Date.now() - days * day) });
  const free: Member = { ...A, plan: "free" };
  await lastActive(FREE_HISTORY_DAYS - 1);
  report((await openChat(free, chatId)) !== null, `a chat from ${FREE_HISTORY_DAYS - 1} days ago opens on Free`);
  await lastActive(FREE_HISTORY_DAYS + 1);
  await db.orm.public.UsageMonth.where({ workspaceId: A.workspaceId }).updateAll({ used: 0 });
  const list = await listChats(free);
  report((await getChat(free, chatId)) === "older" && list.hidden === 1 && !list.chats.some((c) => c.id === chatId), `one from ${FREE_HISTORY_DAYS + 1} days ago is hidden, and counted`);
  const writes = [
    (await sendInChat(free, chatId, { prompt: "Check jobs", concepts: 2, idempotencyKey: randomUUID() })).ok,
    (await editInChat(free, chatId, { action: "edit", prompt: "x", sourceAssetId: oldAd.id, idempotencyKey: randomUUID() })).ok,
    (await queueRetry(free, second)).ok,
    (await queueFill(free, oldAd.id)).ok,
    await selectAsset(free, chatId, oldAd.id),
    await saveHeadline(free, oldAd.id, "x"),
  ];
  report(!writes.some(Boolean) && (await used(A)) === 0 && Boolean(photoId), "and nothing in it can be sent, edited, retried, extended, picked or given a headline");
  report((await openChat(A, chatId)) !== null && (await listChats(A)).hidden === 0, "on Pro it opens again");
}

const PARTS = { ads: adChecks, versions: versionChecks, teams: teamChecks, fills: fillChecks, credits: creditChecks };

/** Runs every part, or only the one named: npm run check:jobs -- versions. Several runs can't meet each other's rows. */
async function checks() {
  const only = process.argv[2];
  const chosen = Object.entries(PARTS).filter(([name]) => !only || name === only);
  if (chosen.length === 0) throw new Error(`No such part. Use ${Object.keys(PARTS).join(" or ")}.`);
  const credits = await generationCredits();
  for (const [, part] of chosen) await part();

  console.log("\nThe whole run");
  // The credits part sets the counters by hand.
  if (!chosen.some(([name]) => name === "credits")) report((await used(A)) === (await owed(A)), "A's count is the cost of every job that didn't fail", await used(A));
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
  const workspaces = WORKSPACES;
  await db.orm.public.Chat.where((chat) => chat.workspaceId.in(workspaces)).deleteAll();
  await db.orm.public.UsageMonth.where((month) => month.workspaceId.in(workspaces)).deleteAll();
  await db.orm.public.User.where((user) => user.id.in([A.userId, B.userId, C.userId, D.userId])).deleteAll();
  const rows = await db.orm.public.Generation.where((job) => job.workspaceId.in(workspaces)).all();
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
