// npm run check:uploads
// Proves product photos are private (prompts/05-uploads.md): Cloudinary refuses unsigned and
// changed requests, and our own functions refuse another user's photo. It uploads small real
// files for two throwaway users, then deletes exactly those files and rows. No AI, no credits.

import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { deflateSync, crc32 } from "node:zlib";
import { db } from "../prisma/db";
import { cloudinaryClient } from "../lib/cloudinary/config";
import { confirmUpload, signUpload, uploadPublicId, type SignedUpload } from "../lib/cloudinary/uploads";
import { signedImageUrl } from "../lib/cloudinary/urls";
import { createChatWithPhoto, getChat, listChats } from "../lib/data/studio";

// A new pair for each run, so runs can't meet each other's rows or files.
const run = randomBytes(4).toString("hex");
const A = `user_check_${run}_a`;
const B = `user_check_${run}_b`;
const T = `org_check_${run}_t`;
const personal = (id: string) => ({ userId: id, workspaceId: id, plan: "free" as const });

let failures = 0;
/** Every address this run may have created, as [type, public id]. */
const touched: ["authenticated" | "upload", string][] = [];

function report(ok: boolean, label: string, detail = "") {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` (${detail})` : ""}`);
}

/** A small solid PNG, so there is no fixture file. */
function png(size: number, rgb: [number, number, number]): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), ...Array.from({ length: size }, () => Buffer.from(rgb))]);
  const pixels = deflateSync(Buffer.concat(Array.from({ length: size }, () => row)));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", pixels),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

/** Sends a file exactly as the browser does. */
async function send(upload: SignedUpload, file: Buffer, changes: Record<string, string | null> = {}) {
  const fields: Record<string, string | null> = { ...upload.fields, ...changes };
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) if (value !== null) body.append(name, value);
  body.append("file", new Blob([new Uint8Array(file)]), "photo");
  if (fields.public_id) touched.push([fields.type === "upload" ? "upload" : "authenticated", fields.public_id]);
  const response = await fetch(upload.url, { method: "POST", body, signal: AbortSignal.timeout(60_000) });
  const json = (await response.json()) as { error?: { message?: string } };
  return { status: response.status, message: json.error?.message ?? "" };
}

async function open(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  await response.arrayBuffer();
  return { status: response.status, reason: response.headers.get("x-cld-error") ?? "" };
}

/** Expects Cloudinary to refuse the URL: 401 for access, 404 where nothing public exists. */
async function refusedUrl(label: string, url: string, expected: number[] = [401]) {
  const { status, reason } = await open(url);
  report(expected.includes(status), label, `${status} ${reason}`.trim());
}

async function refusedUpload(label: string, upload: SignedUpload, file: Buffer, changes: Record<string, string | null> = {}) {
  // Only a refusal of the request itself counts, not an outage.
  const { status, message } = await send(upload, file, changes);
  report(status === 400 || status === 401, label, `${status} ${message.slice(0, 70)}`.trim());
}

/** Runs checks that don't depend on each other at the same time, and waits for all of them before clean up. */
async function together(work: Promise<void>[]) {
  const failed = (await Promise.allSettled(work)).find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}

async function checks() {
  const { cloudinary, cloudName, apiSecret } = cloudinaryClient();
  const base = `https://res.cloudinary.com/${cloudName}/image`;

  console.log("\nControls: the allowed path works");
  const photoA = png(64, [200, 40, 40]);
  const uploadA = signUpload(A);
  const uploadA2 = signUpload(A);
  const uploadB = signUpload(B);
  await together(
    ([["A's photo", uploadA], ["A's second photo", uploadA2], ["B's photo", uploadB]] as const).map(async ([name, upload]) => {
      const { status, message } = await send(upload, photoA);
      report(status === 200, `${name} uploads with the server's signature`, `${status} ${message}`.trim());
    }),
  );
  const idA = uploadPublicId(A, uploadA.uploadId);
  const idB = uploadPublicId(B, uploadB.uploadId);
  const signedThumb = signedImageUrl(idA, "thumb");
  await together(
    ([["thumb", signedThumb], ["full", signedImageUrl(idA, "full")], ["B's thumb", signedImageUrl(idB, "thumb")]] as const).map(async ([name, url]) => {
      const { status, reason } = await open(url);
      report(status === 200, `signed URL opens: ${name}`, `${status} ${reason}`.trim());
    }),
  );

  console.log("\nUnsigned and changed URLs are refused");
  const signature = signedThumb.match(/s--[^/]+--/)?.[0];
  if (!signature) throw new Error("The signed URL has no signature.");
  const flipped = signature[3] === "A" ? "B" : "A";
  await together([
    refusedUrl("unsigned original", `${base}/authenticated/${idA}.png`),
    refusedUrl("unsigned resize", `${base}/authenticated/w_100/${idA}.png`),
    refusedUrl("the signed URL without its signature", signedThumb.replace(`${signature}/`, "")),
    refusedUrl("the same file as public (upload)", `${base}/upload/${idA}.png`, [401, 404]),
    refusedUrl("the same file as private", `${base}/private/${idA}.png`, [401, 404]),
    refusedUrl("the signature on another size", signedThumb.replace("w_320", "w_321")),
    refusedUrl("the signature on the original", `${base}/authenticated/${signature}/${idA}.png`),
    refusedUrl("the signature on another photo", signedThumb.replace(uploadA.uploadId, uploadA2.uploadId)),
    refusedUrl("A's signature on B's photo", signedThumb.replace(idA, idB)),
    refusedUrl("a tampered signature", signedThumb.replace(signature, `s--${flipped}${signature.slice(4)}`)),
  ]);

  console.log("\nChanged uploads are refused");
  const spare = signUpload(A);
  const old: Record<string, string> = { ...signUpload(A).fields, timestamp: String(Math.floor(Date.now() / 1000) - 2 * 60 * 60) };
  delete old.signature;
  delete old.api_key;
  await together([
    refusedUpload("no signature", spare, photoA, { signature: null }),
    refusedUpload("moved into B's folder", spare, photoA, { public_id: uploadPublicId(B, spare.uploadId) }),
    refusedUpload("made public", spare, photoA, { type: "upload" }),
    refusedUpload("overwrite turned on", spare, photoA, { overwrite: "true" }),
    refusedUpload("more formats allowed", spare, GIF, { allowed_formats: "jpg,png,webp,gif" }),
    refusedUpload("a GIF", signUpload(A), GIF),
    refusedUpload("a two hour old signature", spare, photoA, { ...old, signature: cloudinary.utils.api_sign_request(old, apiSecret) }),
  ]);

  const before = await confirmUpload(A, uploadA.uploadId);
  await send(uploadA, png(80, [20, 20, 220]));
  const after = await confirmUpload(A, uploadA.uploadId);
  report(
    before.ok && after.ok && JSON.stringify(before.photo) === JSON.stringify(after.photo) && after.photo.width === 64,
    "sending other pixels to a used address changes nothing",
    after.ok ? `still ${after.photo.width} px` : after.error,
  );

  console.log("\nAnother user's requests are refused");
  report(before.ok, "A can confirm A's photo");
  const theirs = await confirmUpload(B, uploadA.uploadId);
  const missing = await confirmUpload(B, randomUUID());
  report(!theirs.ok && theirs.error === "photo_not_found", "B can't confirm A's photo", theirs.ok ? "confirmed" : theirs.error);
  report(JSON.stringify(theirs) === JSON.stringify(missing), "and it looks the same as an id that doesn't exist");
  const path = await confirmUpload(B, `../../${A}/uploads/${uploadA.uploadId}`);
  report(!path.ok && path.error === "photo_not_found", "B can't reach A's photo with a path as the id");
  if (!before.ok) return;

  console.log("\nTeams");
  const uploadT = signUpload(T);
  const sentT = await send(uploadT, photoA);
  report(sentT.status === 200 && uploadT.fields.public_id === `teams/${T}/uploads/${uploadT.uploadId}`, "a team's photo goes to the team's own folder", String(sentT.status));
  report((await confirmUpload(T, uploadT.uploadId)).ok, "the team can confirm it");
  const outside = await confirmUpload(A, uploadT.uploadId);
  report(JSON.stringify(outside) === JSON.stringify(missing), "a personal account can't, and it looks like an unknown id");

  const input = { prompt: "Check uploads", concepts: 2, idempotencyKey: randomUUID() };
  const sends = await Promise.all(Array.from({ length: 5 }, () => createChatWithPhoto(personal(A), before.photo, input)));
  const chatIds = new Set(sends.map((s) => (s.ok ? s.chatId : s.error)));
  const { chats } = await listChats(personal(A));
  report(sends.every((s) => s.ok) && chatIds.size === 1 && chats.length === 1, "five sends at once with one key make one chat", `${chats.length} chat`);

  const chatId = chats[0]?.id ?? "";
  const mine = await getChat(personal(A), chatId);
  const shown = mine === "older" ? "" : (mine?.messages[0]?.photo?.url ?? "");
  report(shown === signedThumb, "A's chat shows the photo through a signed URL");
  report((await getChat(personal(B), chatId)) === null && (await listChats(personal(B))).chats.length === 0, "B can't read A's chat or see it listed");

  const again = await createChatWithPhoto(personal(A), before.photo, { ...input, idempotencyKey: randomUUID() });
  report(!again.ok && again.error === "photo_used", "a used photo can't start a second chat");
  const stolen = await createChatWithPhoto(personal(B), before.photo, input);
  report(
    !stolen.ok && (await db.orm.public.User.where({ id: B }).first()) === null,
    "even past the check, B can't save A's photo or reuse A's key, and no rows are left",
  );

  console.log("\nAccount settings");
  await refusedUrl("remote fetch URLs are restricted", `${base}/fetch/https://example.com/check-uploads.png`);
  // A public throwaway file, asked for at a new size without a signature.
  const publicId = `check-uploads/${run}`;
  touched.push(["upload", publicId]);
  await cloudinary.uploader.upload(`data:image/png;base64,${photoA.toString("base64")}`, {
    public_id: publicId,
    asset_folder: "check-uploads",
    overwrite: false,
  });
  const strict = await open(`${base}/upload/w_${20 + Math.floor(Math.random() * 40)}/${publicId}.png`);
  report(
    strict.status === 401,
    "strict transformations are on",
    strict.status === 401 ? `401 ${strict.reason}` : `${strict.status}, so they are OFF. Turn them on in Cloudinary Console → Settings → Security`,
  );
}

async function cleanUp() {
  const { cloudinary } = cloudinaryClient();
  const left: string[] = [];
  for (const type of ["authenticated", "upload"] as const) {
    const ids = [...new Set(touched.filter(([t]) => t === type).map(([, id]) => id))];
    if (ids.length === 0) continue;
    await cloudinary.api.delete_resources(ids, { type, resource_type: "image", invalidate: true });
    const rest = (await cloudinary.api.resources_by_ids(ids, { type, resource_type: "image" })) as { resources: { public_id: string }[] };
    left.push(...rest.resources.map((r) => r.public_id));
  }
  // The now empty folders of this run.
  for (const folder of [`users/${A}/uploads`, `users/${A}`, `users/${B}/uploads`, `users/${B}`, `teams/${T}/uploads`, `teams/${T}`, "check-uploads"]) {
    await cloudinary.api.delete_folder(folder).catch(() => undefined);
  }
  for (const id of [A, B]) {
    await db.orm.public.Chat.where({ workspaceId: id }).deleteAll();
    await db.orm.public.UsageMonth.where({ workspaceId: id }).deleteAll();
    await db.orm.public.User.where({ id }).deleteAll();
  }
  const rows = (await listChats(personal(A))).chats.length + (await listChats(personal(B))).chats.length;
  console.log("\nClean up");
  report(left.length === 0 && rows === 0, "every test file and row is gone", left.join(", "));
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
