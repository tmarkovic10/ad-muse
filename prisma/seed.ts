// Development data: the studio's sample chats, as database rows (prompts/04-database.md).
//
//   npx tsx prisma/seed.ts <clerkUserId> [<clerkUserId> …]
//
// Each user gets their own copy of the five sample chats, and "user_other" gets one chat
// that nobody else can open. It refuses any user who already has chats, so it never
// duplicates or deletes anything. Everything is written in one transaction.
//
// Images are the files in public/samples. Their public ids are "samples/<file>/<assetId>",
// which lib/data/images.ts serves from /samples/<file>.png. Real photos and ads are in Cloudinary.

import "dotenv/config";
import { statSync } from "node:fs";
import { join } from "node:path";
import { db } from "./db";
import { adPhotos, productPhotos, type SamplePhoto } from "../lib/data/sample-photos";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type JobStatus = "queued" | "running" | "succeeded" | "failed";

type SeedMessage = {
  text: string;
  at: string;
  /** One entry per image asked for. A succeeded job names the ad it made. */
  jobs?: { status: JobStatus; ad?: SamplePhoto }[];
};

type SeedChat = {
  title: string;
  /** The uploaded product photo. */
  photo: SamplePhoto;
  messages: SeedMessage[];
  /** Select the first finished ad, as a succeeded job would (data model §4). */
  selectFirstAd: boolean;
};

const OTHER_USER_ID = "user_other";

const sampleChats: SeedChat[] = [
  {
    title: "Perfume Campaign",
    photo: productPhotos.perfume,
    selectFirstAd: true,
    messages: [
      { text: "Create a luxury perfume campaign for our new fragrance.", at: "2026-12-20T10:24:00Z" },
      {
        text: "Luxurious, modern, minimal. Use soft light, flower elements, and an elegant headline.",
        at: "2026-12-20T10:25:00Z",
        jobs: [{ status: "succeeded", ad: adPhotos.perfume }],
      },
    ],
  },
  {
    title: "Sneaker Launch",
    photo: productPhotos.sneaker,
    selectFirstAd: false,
    messages: [
      {
        text: "Launch ad for our new sneaker. Bright, energetic, studio light.",
        at: "2026-10-26T15:02:00Z",
        jobs: [{ status: "running" }, { status: "running" }],
      },
    ],
  },
  {
    title: "Headphone Ad",
    photo: productPhotos.headphones,
    selectFirstAd: false,
    messages: [
      {
        text: "A bold ad for our headphones. Yellow, graphic, lots of contrast.",
        at: "2026-10-25T09:40:00Z",
        jobs: [{ status: "queued" }, { status: "queued" }],
      },
    ],
  },
  {
    title: "Skincare Product",
    // STAND-IN: there is no skincare product shot in public/samples, so its ad stands in
    // for the upload. A result needs an uploaded parent and a generate job needs a source.
    photo: adPhotos.skincare,
    selectFirstAd: true,
    messages: [
      {
        text: "Clean, calm ad for our face cream. Water, lilies, soft green.",
        at: "2026-10-24T18:10:00Z",
        jobs: [{ status: "succeeded", ad: adPhotos.skincare }],
      },
      {
        text: "Try two more with warmer light.",
        at: "2026-10-24T18:12:00Z",
        jobs: [{ status: "failed" }, { status: "failed" }],
      },
    ],
  },
  {
    title: "Coffee Brand",
    photo: productPhotos.mug,
    selectFirstAd: true,
    messages: [
      {
        text: "Fresh morning ad for our coffee. Calm, light, a little floral.",
        at: "2026-10-22T08:05:00Z",
        jobs: [{ status: "succeeded", ad: adPhotos.coffee }],
      },
    ],
  },
];

const otherUsersChat: SeedChat = {
  title: "Not yours",
  photo: productPhotos.mug,
  selectFirstAd: false,
  messages: [{ text: "Someone else's chat.", at: "2026-12-01T12:00:00Z" }],
};

const seconds = (iso: string, s: number) => new Date(new Date(iso).getTime() + s * 1000);
const monthOf = (iso: string) => `${iso.slice(0, 7)}-01`;

/** "/samples/ad-perfume.png" → "ad-perfume", and its size on disk. */
function file(photo: SamplePhoto) {
  const name = photo.src.replace(/^\/samples\//, "").replace(/\.png$/, "");
  const bytes = statSync(join(process.cwd(), "public", photo.src)).size;
  return { name, bytes };
}

async function createImage(
  tx: Tx,
  photo: SamplePhoto,
  row: { chatId: string; userId: string; createdAt: Date } & (
    | { kind: "upload" }
    | { kind: "result"; parentId: string; generationId: string }
  ),
) {
  const id = crypto.randomUUID();
  const { name, bytes } = file(photo);
  return tx.orm.public.Asset.create({
    id,
    publicId: `samples/${name}/${id}`,
    cloudinaryAssetId: `sample-${id}`,
    width: photo.width,
    height: photo.height,
    bytes,
    format: "png",
    // Samples are personal chats (prompts/08-teams.md).
    workspaceId: row.userId,
    ...row,
  });
}

/** The monthly counters: used = the cost of every job that didn't fail (the audit invariant). */
function usageByMonth(chats: SeedChat[]) {
  const months = new Map<string, number>();
  for (const message of chats.flatMap((c) => c.messages)) {
    for (const job of message.jobs ?? []) {
      const month = monthOf(message.at);
      months.set(month, (months.get(month) ?? 0) + (job.status === "failed" ? 0 : 1));
    }
  }
  return months;
}

async function seedUser(tx: Tx, userId: string, chats: SeedChat[]) {
  await tx.orm.public.User.upsert({ create: { id: userId }, update: {} });

  for (const [month, used] of usageByMonth(chats)) {
    await tx.orm.public.UsageMonth.create({ workspaceId: userId, month, used });
  }

  for (const chat of chats) {
    const first = chat.messages[0]!.at;
    const last = chat.messages.at(-1)!.at;
    const row = await tx.orm.public.Chat.create({
      userId,
      workspaceId: userId,
      title: chat.title,
      createdAt: new Date(first),
      updatedAt: new Date(last),
    });
    const upload = await createImage(tx, chat.photo, {
      chatId: row.id,
      userId,
      kind: "upload",
      createdAt: new Date(first),
    });

    let firstAd: string | null = null;
    for (const [index, message] of chat.messages.entries()) {
      const key = crypto.randomUUID();
      const sent = await tx.orm.public.Message.create({
        chatId: row.id,
        userId,
        workspaceId: userId,
        action: "generate",
        text: message.text,
        photoAssetId: index === 0 ? upload.id : null,
        idempotencyKey: key,
        createdAt: new Date(message.at),
      });

      for (const [n, job] of (message.jobs ?? []).entries()) {
        const started = job.status === "queued" ? null : seconds(message.at, 2);
        const finished = job.status === "succeeded" || job.status === "failed" ? seconds(message.at, 35) : null;
        const generation = await tx.orm.public.Generation.create({
          chatId: row.id,
          userId,
          workspaceId: userId,
          messageId: sent.id,
          action: "generate",
          sourceAssetId: upload.id,
          status: job.status,
          cost: 1,
          usageMonth: monthOf(message.at),
          idempotencyKey: `${key}:${n}`,
          error: job.status === "failed" ? "Sample failure: the provider refused the request." : null,
          createdAt: new Date(message.at),
          startedAt: started,
          finishedAt: finished,
        });
        if (job.status === "succeeded" && job.ad) {
          const ad = await createImage(tx, job.ad, {
            chatId: row.id,
            userId,
            kind: "result",
            parentId: upload.id,
            generationId: generation.id,
            createdAt: finished!,
          });
          firstAd ??= ad.id;
        }
      }
    }

    if (chat.selectFirstAd && firstAd) {
      await tx.orm.public.Chat.where({ id: row.id }).updateFirst({ selectedAssetId: firstAd });
    }
  }
}

async function count() {
  const n = async (rows: PromiseLike<unknown[]>) => (await rows).length;
  const generations = await db.orm.public.Generation.select("status").all();
  const byStatus = Object.groupBy(generations, (g) => g.status);
  return {
    users: await n(db.orm.public.User.all()),
    chats: await n(db.orm.public.Chat.all()),
    messages: await n(db.orm.public.Message.all()),
    uploads: await n(db.orm.public.Asset.where({ kind: "upload" }).all()),
    results: await n(db.orm.public.Asset.where({ kind: "result" }).all()),
    generations: Object.fromEntries(Object.entries(byStatus).map(([s, rows]) => [s, rows?.length ?? 0])),
    usage: (await db.orm.public.UsageMonth.select("workspaceId", "month", "used").all()).map(
      (u) => `${u.workspaceId} ${u.month} used ${u.used}`,
    ),
  };
}

async function main() {
  const userIds = process.argv.slice(2);
  if (userIds.length === 0 || userIds.some((id) => !id.startsWith("user_"))) {
    console.error("Usage: npx tsx prisma/seed.ts <clerkUserId> [<clerkUserId> …]");
    process.exit(1);
  }

  for (const userId of userIds) {
    if (await db.orm.public.Chat.where({ userId }).first()) {
      console.error(`${userId} already has chats. Nothing was written.`);
      process.exit(1);
    }
  }
  const otherHasChats = Boolean(await db.orm.public.Chat.where({ userId: OTHER_USER_ID }).first());

  await db.transaction(async (tx) => {
    for (const userId of userIds) await seedUser(tx, userId, sampleChats);
    if (!otherHasChats) await seedUser(tx, OTHER_USER_ID, [otherUsersChat]);
  });

  console.log(`Seeded ${userIds.join(", ")}${otherHasChats ? "" : ` and ${OTHER_USER_ID}`}.`);
  console.log(await count());
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.close());
