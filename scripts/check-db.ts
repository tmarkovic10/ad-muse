// npm run check:db
// Proves the database itself refuses rows that break the data model (docs/data-model.md):
// "same chat" composite foreign keys, CHECKs, unique keys and the one-live-fill index.
// Everything runs in one transaction that always rolls back, so it leaves no rows.

import "dotenv/config";
import { db } from "../prisma/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

class Rollback extends Error {}

let failures = 0;

function report(ok: boolean, label: string, detail: string) {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label}${detail ? ` (${detail})` : ""}`);
}

/** Runs fn in a savepoint and expects Postgres to refuse it with sqlState (or its class) and a constraint name starting with constraint. */
async function refused(tx: Tx, label: string, sqlState: string, constraint: string, fn: (c: Tx) => Promise<unknown>) {
  try {
    await tx.transaction(async (inner) => {
      await fn(inner);
    });
    report(false, label, "the database accepted it");
  } catch (error) {
    const e = error as { sqlState?: string; constraint?: string };
    const ok = (e.sqlState ?? "").startsWith(sqlState) && (e.constraint ?? "").startsWith(constraint);
    report(ok, label, `${e.sqlState ?? "no sqlState"} ${e.constraint ?? String(error)}`);
  }
}

/** Runs fn in a savepoint and expects it to succeed. */
async function accepted(tx: Tx, label: string, fn: (c: Tx) => Promise<unknown>) {
  try {
    await tx.transaction(async (inner) => {
      await fn(inner);
    });
    report(true, label, "");
  } catch (error) {
    const e = error as { sqlState?: string; constraint?: string };
    report(false, label, `${e.sqlState ?? ""} ${e.constraint ?? String(error)}`);
  }
}

const MONTH = "2026-12-01";

async function main() {
  try {
    await db.transaction(async (tx) => {
      // Two users, each with one chat holding one uploaded photo.
      const a = "user_check_a";
      const b = "user_check_b";
      await tx.orm.public.User.create({ id: a });
      await tx.orm.public.User.create({ id: b });
      await tx.orm.public.UsageMonth.create({ workspaceId: a, month: MONTH, used: 0 });
      const chatA = await tx.orm.public.Chat.create({ workspaceId: a, userId: a, title: "Chat A" });
      const chatB = await tx.orm.public.Chat.create({ workspaceId: b, userId: b, title: "Chat B" });
      const upload = (chatId: string, userId: string, name: string) =>
        tx.orm.public.Asset.create({
          chatId,
          workspaceId: userId,
          userId,
          kind: "upload",
          publicId: `check/${name}`,
          cloudinaryAssetId: `check-${name}`,
          width: 100,
          height: 100,
          bytes: 1000,
          format: "png",
        });
      const photoA = await upload(chatA.id, a, "a");
      const photoB = await upload(chatB.id, b, "b");
      const generation = (c: Tx, fields: Partial<Parameters<typeof tx.orm.public.Generation.create>[0]>) =>
        c.orm.public.Generation.create({
          chatId: chatA.id,
          workspaceId: a,
          userId: a,
          action: "fill",
          sourceAssetId: photoA.id,
          status: "queued",
          cost: 1,
          usageMonth: MONTH,
          idempotencyKey: crypto.randomUUID(),
          ...fields,
        });

      console.log("Same chat, same workspace (composite foreign keys)");
      await refused(tx, "a message in another user's chat", "23503", "Message_chatId_workspaceId_fkey", (c) =>
        c.orm.public.Message.create({ chatId: chatA.id, workspaceId: b, userId: b, action: "generate", text: "hi", idempotencyKey: "k1" }),
      );
      await refused(tx, "a message whose photo is in another chat", "23503", "Message_photoAssetId_chatId_fkey", (c) =>
        c.orm.public.Message.create({
          chatId: chatA.id,
          workspaceId: a,
          userId: a,
          action: "generate",
          text: "hi",
          photoAssetId: photoB.id,
          idempotencyKey: "k2",
        }),
      );
      await refused(tx, "selecting an image from another chat", "23503", "Chat_selectedAssetId_id_fkey", (c) =>
        c.orm.public.Chat.where({ id: chatA.id }).updateFirst({ selectedAssetId: photoB.id }),
      );
      await refused(tx, "a job whose source is in another chat", "23503", "Generation_sourceAssetId_chatId_fkey", (c) =>
        generation(c, { sourceAssetId: photoB.id }),
      );
      await refused(tx, "a job charged to a month with no counter row", "23503", "Generation_workspaceId_usageMonth_fkey", (c) =>
        generation(c, { usageMonth: "2026-11-01" }),
      );
      await accepted(tx, "selecting an image from the same chat", (c) =>
        c.orm.public.Chat.where({ id: chatA.id }).updateFirst({ selectedAssetId: photoA.id }),
      );

      console.log("Teams");
      const team = "org_check_t";
      const teamChat = await tx.orm.public.Chat.create({ workspaceId: team, userId: a, title: "Team chat" });
      await accepted(tx, "a teammate's message in the team's chat", (c) =>
        c.orm.public.Message.create({ chatId: teamChat.id, workspaceId: team, userId: b, action: "generate", text: "hi", idempotencyKey: "t1" }),
      );
      await refused(tx, "a personal message in the team's chat", "23503", "Message_chatId_workspaceId_fkey", (c) =>
        c.orm.public.Message.create({ chatId: teamChat.id, workspaceId: a, userId: a, action: "generate", text: "hi", idempotencyKey: "t2" }),
      );
      await refused(tx, "a chat in someone else's personal account", "23514", "Chat_personal_is_own", (c) =>
        c.orm.public.Chat.create({ workspaceId: a, userId: b, title: "Planted" }),
      );
      await refused(tx, "a message in someone else's personal chat", "23514", "Message_personal_is_own", (c) =>
        c.orm.public.Message.create({ chatId: chatA.id, workspaceId: a, userId: b, action: "generate", text: "hi", idempotencyKey: "t3" }),
      );
      await refused(tx, "a photo in someone else's personal chat", "23514", "Asset_personal_is_own", (c) =>
        c.orm.public.Asset.create({ chatId: chatA.id, workspaceId: a, userId: b, kind: "upload", publicId: "check/t", cloudinaryAssetId: "check-t", width: 1, height: 1, bytes: 1, format: "png" }),
      );
      await refused(tx, "a job in someone else's personal chat", "23514", "Generation_personal_is_own", (c) => generation(c, { userId: b }));

      console.log("CHECKs");
      await refused(tx, "an empty chat title", "23514", "Chat_title_length", (c) =>
        c.orm.public.Chat.create({ workspaceId: a, userId: a, title: "" }),
      );
      await refused(tx, "a chat title over 80 characters", "23514", "Chat_title_length", (c) =>
        c.orm.public.Chat.create({ workspaceId: a, userId: a, title: "x".repeat(81) }),
      );
      await refused(tx, "a prompt over 500 characters", "23514", "Message_text_length", (c) =>
        c.orm.public.Message.create({ chatId: chatA.id, workspaceId: a, userId: a, action: "generate", text: "x".repeat(501), idempotencyKey: "k3" }),
      );
      await refused(tx, "a generate message with a source ad", "23514", "Message_source_matches_action", (c) =>
        c.orm.public.Message.create({
          chatId: chatA.id,
          workspaceId: a,
          userId: a,
          action: "generate",
          text: "hi",
          sourceAssetId: photoA.id,
          idempotencyKey: "k4",
        }),
      );
      await refused(tx, "an upload that is a GIF", "23514", "Asset_upload_file", (c) =>
        c.orm.public.Asset.create({
          chatId: chatA.id,
          workspaceId: a,
          userId: a,
          kind: "upload",
          publicId: "check/gif",
          cloudinaryAssetId: "check-gif",
          width: 1,
          height: 1,
          bytes: 1,
          format: "gif",
        }),
      );
      await refused(tx, "a result with no parent", "23514", "Asset_parent_matches_kind", async (c) => {
        const job = await generation(c, {});
        await c.orm.public.Asset.create({
          chatId: chatA.id,
          workspaceId: a,
          userId: a,
          kind: "result",
          generationId: job.id,
          publicId: "check/orphan",
          cloudinaryAssetId: "check-orphan",
          width: 1,
          height: 1,
          bytes: 1,
          format: "png",
        });
      });
      await refused(tx, "a failed job with no error", "23514", "Generation_error_iff_failed", (c) =>
        generation(c, { status: "failed", startedAt: new Date(), finishedAt: new Date() }),
      );
      await refused(tx, "a succeeded job with no finish time", "23514", "Generation_finished_iff_done", (c) =>
        generation(c, { status: "succeeded", startedAt: new Date() }),
      );
      await refused(tx, "a queued job with a start time", "23514", "Generation_queued_not_started", (c) =>
        generation(c, { startedAt: new Date() }),
      );
      await refused(tx, "a negative cost", "23514", "Generation_cost_nonnegative", (c) => generation(c, { cost: -1 }));
      await refused(tx, "a fill job tied to a message", "23514", "Generation_message_matches_action", async (c) => {
        const message = await c.orm.public.Message.create({
          chatId: chatA.id,
          workspaceId: a,
          userId: a,
          action: "generate",
          text: "hi",
          idempotencyKey: "k5",
        });
        await generation(c, { messageId: message.id });
      });
      await refused(tx, "a badly formed direction key", "23514", "Generation_direction_key", (c) =>
        generation(c, { prompt: "p", direction: "Studio" }),
      );
      await refused(tx, "a status outside the enum (raw SQL)", "23514", "Generation_status_check", async (c) => {
        const job = await generation(c, {});
        await c.execute(c.raw.sql`UPDATE "Generation" SET status = 'done' WHERE id = ${job.id}::uuid`.affectedCount().build());
      });
      await refused(tx, "a usage month that isn't the first day", "23514", "UsageMonth_first_day", (c) =>
        c.orm.public.UsageMonth.create({ workspaceId: b, month: "2026-12-15", used: 0 }),
      );
      await refused(tx, "a deleted cost above what was used", "23514", "UsageMonth_deleted_cost_within_used", (c) =>
        c.orm.public.UsageMonth.create({ workspaceId: b, month: MONTH, used: 1, deletedCost: 2 }));
      await refused(tx, "a negative deleted cost", "23514", "UsageMonth_deleted_cost_within_used", (c) =>
        c.orm.public.UsageMonth.create({ workspaceId: b, month: MONTH, used: 1, deletedCost: -1 }));
      await refused(tx, "a negative usage count", "23514", "UsageMonth_", (c) =>
        c.orm.public.UsageMonth.where({ workspaceId: a, month: MONTH }).updateFirst({ used: -1 }),
      );

      console.log("Unique keys (idempotency and one live fill per image)");
      await tx.orm.public.Message.create({ chatId: chatA.id, workspaceId: a, userId: a, action: "generate", text: "hi", idempotencyKey: "same" });
      await refused(tx, "the same Send pressed twice", "23505", "Message_workspaceId_idempotencyKey_key", (c) =>
        c.orm.public.Message.create({ chatId: chatA.id, workspaceId: a, userId: a, action: "generate", text: "hi", idempotencyKey: "same" }),
      );
      await accepted(tx, "another account using the same key", (c) =>
        c.orm.public.Message.create({ chatId: chatB.id, workspaceId: b, userId: b, action: "generate", text: "hi", idempotencyKey: "same" }),
      );
      const fill = await generation(tx, {});
      await refused(tx, "a second live fill of one image", "23505", "Generation_one_rendition", (c) => generation(c, {}));
      await tx.orm.public.Generation.where({ id: fill.id }).updateFirst({
        status: "failed",
        startedAt: new Date(),
        finishedAt: new Date(),
        error: "check",
      });
      await accepted(tx, "a new fill once the first one failed", (c) => generation(c, {}));

      console.log("Deleting");
      await refused(tx, "deleting a user who still has work, which a team may be using", "23", "", (c) =>
        c.orm.public.User.where({ id: a }).deleteFirst(),
      );
      await accepted(tx, "deleting a chat removes its messages, images and jobs, and the team's chat stays", async (c) => {
        await c.orm.public.Chat.where({ workspaceId: a }).deleteAll();
        const left = [
          await c.orm.public.Message.where({ workspaceId: a }).all(),
          await c.orm.public.Asset.where({ workspaceId: a }).all(),
          await c.orm.public.Generation.where({ workspaceId: a }).all(),
        ].reduce((n, rows) => n + rows.length, 0);
        if (left !== 0) throw new Error(`${left} rows left behind`);
        if (!(await c.orm.public.Chat.where({ id: teamChat.id }).first())) throw new Error("the team's chat is gone");
      });

      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }

  const left = await db.orm.public.User.where((u) => u.id.in(["user_check_a", "user_check_b"])).all();
  report(left.length === 0, "rolled back, no rows left", "");

  await db.close();
  if (failures > 0) {
    console.log(`\n${failures} check(s) failed`);
    process.exit(1);
  }
  console.log("\nAll checks passed");
}

main().catch(async (error) => {
  console.error(error);
  await db.close();
  process.exit(1);
});
