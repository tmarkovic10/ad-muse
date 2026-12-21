// npm run check:delete
// Proves that deleting a chat or an account removes exactly what it should, and that a delete which stops
// anywhere is finished by simply trying again (prompts/12-profile.md). Free: finished images are small
// stand-ins it uploads itself. It makes real rows, files, and Clerk users and teams, all throwaway, and
// removes exactly those. Name a part to run it alone: npm run check:delete -- chat. "chat" and "race" can run
// beside anything. "early", "late" and "teams" ask Clerk a lot, so run those one after another.

import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { createClerkClient } from "@clerk/nextjs/server";
import { DELETE_STEPS, Stopped, deleteAccount, isLeaving, planTeams, type DeleteStep } from "../lib/account/delete";
import { cloudinaryClient } from "../lib/cloudinary/config";
import { deleteImages } from "../lib/cloudinary/delete";
import { resultPublicId } from "../lib/cloudinary/generation";
import { uploadPublicId } from "../lib/cloudinary/uploads";
import { deleteChat } from "../lib/data/delete-chat";
import { createChatWithPhoto, getChat, listChats, sendInChat } from "../lib/data/studio";
import type { Member } from "../lib/data/types";
import { claim, complete, fail } from "../lib/jobs/transitions";
import { db } from "../prisma/db";

const run = randomBytes(4).toString("hex");
const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
/** Clerk's development instance answers 429 when asked too often. Only this script's own calls wait. */
async function calmly<T>(ask: () => Promise<T>): Promise<T> {
  for (let tries = 3; ; tries--) {
    try {
      return await ask();
    } catch (error) {
      if ((error as { status?: number }).status !== 429 || tries === 0) throw error;
      await sleep(10_000);
    }
  }
}

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

let failures = 0;
const users = new Set<string>();
const teams = new Set<string>();
const files = new Set<string>();

function report(ok: boolean, label: string, detail: unknown = "") {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label}${detail === "" ? "" : ` (${String(detail)})`}`);
}

const upload = async (publicId: string, type: "authenticated" | "upload") => {
  files.add(publicId);
  const stored: unknown = await cloudinaryClient().cloudinary.uploader.upload(PIXEL, { public_id: publicId, type, overwrite: false });
  return stored as { asset_id: string };
};

/** Which of these files Cloudinary still has, private or public. Two admin calls, and the free plan has 500 an hour. */
async function storedIds(ids: string[]) {
  const { cloudinary } = cloudinaryClient();
  const answers = await Promise.all(
    (["authenticated", "upload"] as const).map(
      (type) => cloudinary.api.resources_by_ids(ids, { type, resource_type: "image" }) as Promise<{ resources: { public_id: string }[] }>,
    ),
  );
  return new Set(answers.flatMap(({ resources }) => resources.map((file) => file.public_id)));
}
const stored = async (ids: string[]) => (await storedIds(ids)).size;

type Made = { chatId: string; files: string[] };

/** A chat with a real photo, one finished ad, and one failed ad that left a public image behind. */
async function newChat(caller: Member): Promise<Made> {
  const publicId = uploadPublicId(caller.workspaceId, randomUUID());
  const { asset_id } = await upload(publicId, "authenticated");
  const photo = { publicId, cloudinaryAssetId: asset_id, width: 1, height: 1, bytes: 68, format: "png" as const };
  const sent = await createChatWithPhoto(caller, photo, { prompt: "Check delete", concepts: 2, idempotencyKey: randomUUID() });
  if (!sent.ok) throw new Error(sent.error);
  const [good, bad] = sent.jobIds as [string, string];
  const [image] = await Promise.all([upload(resultPublicId(good), "authenticated"), upload(resultPublicId(bad), "upload")]);
  await claim(caller, good);
  await complete(caller, good, { publicId: resultPublicId(good), cloudinaryAssetId: image.asset_id, width: 1, height: 1, bytes: 68, format: "png" });
  await fail(caller, bad, "check");
  return { chatId: sent.chatId, files: [publicId, resultPublicId(good), resultPublicId(bad)] };
}

const rowsOf = async (workspaceId: string) =>
  (await db.orm.public.Chat.where({ workspaceId }).select("id").all()).length +
  (await db.orm.public.Generation.where({ workspaceId }).select("id").all()).length +
  (await db.orm.public.UsageMonth.where({ workspaceId }).select("month").all()).length;

const month = async (workspaceId: string) => db.orm.public.UsageMonth.where({ workspaceId }).select("used", "deletedCost").firstOrThrow();
const owed = async (workspaceId: string) =>
  (await db.orm.public.Generation.where({ workspaceId }).all()).filter((job) => job.status !== "failed").reduce((sum, job) => sum + job.cost, 0);

type Deleter = Member & { isAdmin: boolean };
const fake = (name: string): Deleter => {
  const id = `user_check_${run}_${name}`;
  users.add(id);
  return { userId: id, workspaceId: id, plan: "pro", isAdmin: false };
};

async function chatChecks() {
  console.log("\nDeleting a chat");
  const [a, b] = [fake("a"), fake("b")];
  const team = `org_check_${run}_t`;
  teams.add(team);
  const inTeam = (who: Deleter, isAdmin = false): Deleter => ({ ...who, workspaceId: team, plan: "team", isAdmin });

  const [first, second, teamChat, teamChat2, others] = await Promise.all([newChat(a), newChat(a), newChat(inTeam(a)), newChat(inTeam(a)), newChat(b)]);
  report((await stored(first.files)) === 3, "the stand-ins are there: a photo, an ad and a failed ad's image");

  const before = await month(a.workspaceId);
  const both = await Promise.all([deleteChat(a, first.chatId), deleteChat(a, first.chatId)]);
  const after = await month(a.workspaceId);
  report(both.some((r) => r.ok) && (await getChat(a, first.chatId)) === null && (await stored(first.files)) === 0, "two deletes at once remove the chat and its 3 images");
  report(after.used === before.used && after.deletedCost === 1 && after.used === (await owed(a.workspaceId)) + after.deletedCost, "no generation comes back, and the count still adds up", `used ${after.used}, deleted ${after.deletedCost}`);
  report((await stored([...second.files, ...others.files])) === 6 && (await getChat(a, second.chatId)) !== null, "the other chats keep their images");

  report(!(await deleteChat(b, second.chatId)).ok && !(await deleteChat(a, "nope")).ok, "someone else's chat is not found");
  report(!(await deleteChat(inTeam(b), teamChat.chatId)).ok, "a member can't delete a teammate's chat");
  report((await listChats(inTeam(b))).chats.every((c) => !c.canDelete) && (await listChats(inTeam(b, true))).chats.every((c) => c.canDelete), "and only an admin is offered it");
  report((await deleteChat(inTeam(b, true), teamChat.chatId)).ok && (await deleteChat(inTeam(a), teamChat2.chatId)).ok, "an admin can, and so can its author");

  const sent = await sendInChat(a, second.chatId, { prompt: "Check delete", concepts: 2, idempotencyKey: randomUUID() });
  if (!sent.ok) throw new Error(sent.error);
  const refused = await deleteChat(a, second.chatId);
  report(!refused.ok && refused.error === "still_making" && !(await listChats(a)).chats.some((c) => c.deleting), "nothing is deleted while an ad is being made");
  await Promise.all(sent.jobIds.map((id) => fail(a, id, "check")));

  // As if the server stopped between the mark and the files.
  await db.orm.public.Chat.where({ id: second.chatId }).updateAll({ deletedAt: new Date() });
  const late = await sendInChat(a, second.chatId, { prompt: "Check delete", concepts: 2, idempotencyKey: randomUUID() });
  report(!late.ok && (await getChat(a, second.chatId)) === null, "a half deleted chat can't be opened or sent to");
  report((await listChats(a)).chats.some((c) => c.id === second.chatId && c.deleting), "but it is listed, to try again");
  report((await deleteChat(a, second.chatId)).ok && (await stored(second.files)) === 0, "and trying again finishes it");
}

async function raceChecks() {
  console.log("\nA send racing a delete");
  const a = fake("race");
  let sends = 0;
  let deletes = 0;
  let wrong = 0;
  // The delete starts 0 to 2,850 ms after the send, so each side wins some of them.
  const round = async (headStart: number) => {
    const { id: chatId } = await db.transaction(async (tx) => {
      await tx.orm.public.User.upsert({ create: { id: a.userId }, update: {} });
      const chat = await tx.orm.public.Chat.create({ userId: a.userId, workspaceId: a.workspaceId, title: "Race" });
      const name = randomUUID();
      await tx.orm.public.Asset.create({ chatId: chat.id, userId: a.userId, workspaceId: a.workspaceId, kind: "upload", publicId: `samples/race/${name}`, cloudinaryAssetId: name, width: 1, height: 1, bytes: 1, format: "png" });
      return chat;
    });
    const [sent, gone] = await Promise.all([sendInChat(a, chatId, { prompt: "Race", concepts: 2, idempotencyKey: randomUUID() }), sleep(headStart).then(() => deleteChat(a, chatId))]);
    if (sent.ok) sends++;
    if (gone.ok) deletes++;
    if (sent.ok === gone.ok) wrong++;
    if (sent.ok) await Promise.all(sent.jobIds.map((id) => fail(a, id, "check")));
  };
  for (let i = 0; i < 4; i++) await Promise.all(Array.from({ length: 5 }, (_, j) => round((i * 5 + j) * 150)));
  report(wrong === 0 && sends > 0 && deletes > 0, "in 20 races exactly one of them won each time", `${sends} sends, ${deletes} deletes`);

  // The account's mark against a new send, the same way.
  let bad = 0;
  await Promise.all(
    Array.from({ length: 5 }, async (_, i) => {
      const who = fake(`mark${i}`);
      const photo = { publicId: `samples/mark/${run}${i}`, cloudinaryAssetId: `mark-${run}-${i}`, width: 1, height: 1, bytes: 1, format: "png" as const };
      const [sent, left] = await Promise.all([
        createChatWithPhoto(who, photo, { prompt: "Race", concepts: 2, idempotencyKey: randomUUID() }),
        sleep(i * 200).then(() => deleteAccount(who.userId, "mark")).catch((error: unknown) => (error instanceof Stopped ? { ok: true as const } : Promise.reject(error))),
      ]);
      if (sent.ok === left.ok) bad++;
    }),
  );
  report(bad === 0, "an account can't be marked while a send of theirs gets through");
}

async function person(name: string) {
  const user = await calmly(() => clerk.users.createUser({
    emailAddress: [`check-delete-${run}-${name}+clerk_test@example.com`],
    firstName: name,
    password: `${randomUUID()}-Aa1`,
  }));
  users.add(user.id);
  return user.id;
}

async function team(name: string, admin: string, members: string[] = []) {
  const { id } = await calmly(() => clerk.organizations.createOrganization({ name: `Check ${run} ${name}`, createdBy: admin }));
  teams.add(id);
  // One by one, so who has been in it longest is clear.
  for (const userId of members) await calmly(() => clerk.organizations.createOrganizationMembership({ organizationId: id, userId, role: "org:member" }));
  return id;
}

const isGone = (ask: () => Promise<unknown>) => calmly(ask).then(() => false, (error: { status?: number }) => error.status === 404);
const admins = async (organizationId: string) =>
  (await calmly(() => clerk.organizations.getOrganizationMembershipList({ organizationId }))).data
    .filter((m) => m.role === "org:admin")
    .map((m) => m.publicUserData?.userId);

const as = (userId: string, workspaceId = userId): Member => ({ userId, workspaceId, plan: workspaceId === userId ? "pro" : "team" });

/** Stops the delete after one step, tries again, and compares what is left. */
async function stopAndRetry(step: DeleteStep, keeper: string) {
  const userId = await person(step);
  const [shared, solo] = await Promise.all([team(`${step} shared`, userId, [keeper]), team(`${step} solo`, userId)]);
  const [mine, ours, alone] = await Promise.all([newChat(as(userId)), newChat(as(userId, shared)), newChat(as(userId, solo))]);
  const unsent = uploadPublicId(userId, randomUUID());
  await upload(unsent, "authenticated");

  const stopped = await deleteAccount(userId, step).then(() => false, (error: unknown) => error instanceof Stopped);
  const signedIn = !(await isGone(() => clerk.users.getUser(userId)));
  const second = await deleteAccount(userId);

  const left = await storedIds([...mine.files, unsent, ...alone.files, ...ours.files]);
  const still = (ids: string[]) => ids.filter((id) => left.has(id)).length;

  const wrong = [
    !stopped && "it didn't stop",
    signedIn !== (step !== "clerk") && "Clerk's user went too early",
    !second.ok && "the second try failed",
    (await rowsOf(userId)) > 0 && "personal rows left",
    still([...mine.files, unsent]) > 0 && "personal files left",
    !(await isGone(() => clerk.users.getUser(userId))) && "the Clerk user is left",
    !(await isLeaving(userId)) && "no tombstone",
    (await rowsOf(solo)) + still(alone.files) > 0 && "the solo team's work is left",
    !(await isGone(() => clerk.organizations.getOrganization({ organizationId: solo }))) && "the solo team is left",
    still(ours.files) !== 3 && "a shared team's file is gone",
    (await getChat(as(keeper, shared), ours.chatId)) === null && "a shared team's chat is gone",
    (await admins(shared)).join() !== keeper && "the shared team's admin is wrong",
  ].filter(Boolean);
  report(wrong.length === 0, `stopped after "${step}", tried again`, wrong.join(", "));
}

async function accountChecks(steps: DeleteStep[]) {
  console.log(`\nDeleting an account that stops after ${steps.join(", ")}`);
  const keeper = await person("keeper");
  await Promise.all(steps.map((step) => stopAndRetry(step, keeper)));
}

async function teamChecks() {
  console.log("\nTeams, and what a deleted person can still do");
  const [boss, old, young, twin1, twin2, third] = await Promise.all(["boss", "old", "young", "twin1", "twin2", "third"].map(person)) as [string, string, string, string, string, string];
  const [shared, pair] = await Promise.all([team("shared", boss, [old, young]), team("pair", twin1, [twin2, third])]);
  await clerk.organizations.updateOrganizationMembership({ organizationId: pair, userId: twin2, role: "org:admin" });

  const [plan] = await planTeams(boss);
  report(plan?.fate === "handed_over" && plan.next.userId === old, "the longest-standing member is next");
  const [kept] = await planTeams(young);
  report(kept?.fate === "kept", "a team whose member leaves stays as it is");

  const sent = await createChatWithPhoto(as(boss), { publicId: `samples/live/${run}`, cloudinaryAssetId: `live-${run}`, width: 1, height: 1, bytes: 1, format: "png" }, { prompt: "Check delete", concepts: 2, idempotencyKey: randomUUID() });
  if (!sent.ok) throw new Error(sent.error);
  const busy = await deleteAccount(boss);
  report(!busy.ok && !(await isLeaving(boss)), "an account isn't deleted while an ad is being made");
  await Promise.all(sent.jobIds.map((id) => fail(as(boss), id, "check")));

  const twice = await Promise.all([deleteAccount(boss), deleteAccount(boss)].map((work) => work.then((r) => r.ok, () => false)));
  const finish = twice.every(Boolean) || (await deleteAccount(boss)).ok;
  report(finish && (await isGone(() => clerk.users.getUser(boss))) && (await admins(shared)).join() === old, "pressing Delete twice at once is safe, and the team has its new admin", twice.join());

  const late = await createChatWithPhoto(as(boss), { publicId: `samples/late/${run}`, cloudinaryAssetId: `late-${run}`, width: 1, height: 1, bytes: 1, format: "png" }, { prompt: "Check delete", concepts: 2, idempotencyKey: randomUUID() });
  report(!late.ok && late.error === "account_deleted" && (await rowsOf(boss)) === 0, "a session that outlives the account can't write");

  const leaving = await Promise.all([twin1, twin2].map((id) => deleteAccount(id).then((r) => r.ok, () => false)));
  const again = await Promise.all([twin1, twin2].map((id, i) => leaving[i] || deleteAccount(id).then((r) => r.ok)));
  report(again.every(Boolean) && (await admins(pair)).join() === third, "when both admins leave at once, the member left becomes admin", leaving.join());
}

const PARTS = {
  chat: chatChecks,
  race: raceChecks,
  // In two halves, so each takes under a minute.
  early: () => accountChecks(DELETE_STEPS.slice(0, 3)),
  late: () => accountChecks(DELETE_STEPS.slice(3)),
  teams: teamChecks,
};

/** Each service is cleaned on its own, so one that refuses doesn't leave the others full. */
async function cleanUp() {
  const workspaces = [...users, ...teams];
  const realTeams = [...teams].filter((id) => !id.startsWith("org_check_"));
  const realUsers = [...users].filter((id) => !id.startsWith("user_check_"));
  const removed = (ask: () => Promise<unknown>) => calmly(ask).catch((error: { status?: number }) => {
    if (error.status !== 404) throw error;
  });
  const work = {
    files: async () => {
      const jobs = await db.orm.public.Generation.where((job) => job.workspaceId.in(workspaces)).select("id").all();
      await deleteImages([...new Set([...files, ...jobs.map((job) => resultPublicId(job.id))])]);
    },
    rows: async () => {
      await db.orm.public.Chat.where((chat) => chat.workspaceId.in(workspaces)).deleteAll();
      await db.orm.public.UsageMonth.where((row) => row.workspaceId.in(workspaces)).deleteAll();
      await db.orm.public.User.where((user) => user.id.in([...users])).deleteAll();
    },
    teams: async () => {
      for (const id of realTeams) await removed(() => clerk.organizations.deleteOrganization(id));
    },
    users: async () => {
      for (const id of realUsers) await removed(() => clerk.users.deleteUser(id));
    },
  };
  const left: string[] = [];
  for (const [name, clean] of Object.entries(work)) {
    if (workspaces.length > 0) await clean().catch((error: unknown) => left.push(`${name}: ${error instanceof Error ? error.message : "refused"}`));
  }
  report(left.length === 0, "clean up: every test row, file, user and team is gone", left.length > 0 ? `${left.join(", ")}. Look for ${run}.` : "");
}

async function main() {
  const only = process.argv[2];
  const chosen = Object.entries(PARTS).filter(([name]) => !only || name === only);
  if (chosen.length === 0) throw new Error(`No such part. Use ${Object.keys(PARTS).join(" or ")}.`);
  try {
    for (const [, part] of chosen) await part();
  } finally {
    await cleanUp();
  }
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  if (failures > 0) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Cloudinary refused a call the script needs.");
    process.exitCode = 1;
  })
  .finally(() => db.close());
