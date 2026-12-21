// Deletes a person's account (prompts/12-profile.md). Each step can be repeated, and Clerk's user goes last,
// so after a failure they are still signed in and can press Delete again. What they made in a team that
// has other members stays with the team, so personal rows are always found by workspaceId, never by userId.

import { uploadFolder } from "@/lib/cloudinary/uploads";
import { deleteUploads } from "@/lib/cloudinary/delete";
import { StillMaking, deleteChatImages, refuseWhileMaking, settleStaleJobs } from "@/lib/data/delete-chat";
import { db } from "@/prisma/db";
import { listMembers, listTeams, makeAdmin, removeTeam, removeUser, stopPlan, type Team, type TeamMember } from "./clerk";

/** What becomes of one of their teams. */
export type TeamPlan = { id: string; name: string } & (
  | { fate: "deleted" }
  /** They are its only admin, so next takes over. */
  | { fate: "handed_over"; next: Pick<TeamMember, "userId" | "name"> }
  | { fate: "kept" }
);

/** True once Delete account was pressed, also when it didn't finish. The row stays after it did. */
export async function isLeaving(userId: string): Promise<boolean> {
  const user = await db.orm.public.User.where({ id: userId }).select("deletedAt").first();
  return Boolean(user?.deletedAt);
}

async function planTeam(userId: string, { id, name, isAdmin }: Team): Promise<TeamPlan> {
  const others = (await listMembers(id)).filter((member) => member.userId !== userId);
  if (others.length === 0) return { id, name, fate: "deleted" };
  if (!isAdmin) return { id, name, fate: "kept" };
  // Someone who is leaving too can't be counted on, or two admins leaving together would each rely on the other.
  const ids = others.map((member) => member.userId);
  const leaving = await db.orm.public.User.where((user) => user.id.in(ids)).where((user) => user.deletedAt.isNotNull()).select("id").all();
  const staying = others.filter((member) => !leaving.some((user) => user.id === member.userId));
  if (staying.some((member) => member.isAdmin)) return { id, name, fate: "kept" };
  return { id, name, fate: "handed_over", next: staying[0] ?? others[0]! };
}

/** What deleting this account does to each team. The dialog shows it, and the delete asks again. */
export async function planTeams(userId: string): Promise<TeamPlan[]> {
  const teams = await listTeams(userId);
  return Promise.all(teams.map((team) => planTeam(userId, team)));
}

/** Files, then rows. Only for a personal account or a team nobody else is in. */
async function purgeFiles(workspaceId: string) {
  await deleteUploads(uploadFolder(workspaceId));
  await deleteChatImages({ workspaceId });
}

async function purgeRows(workspaceId: string) {
  await db.transaction(async (tx) => {
    await tx.orm.public.Chat.where({ workspaceId }).deleteAll();
    await tx.orm.public.UsageMonth.where({ workspaceId }).deleteAll();
  });
}

async function leaveTeam(team: TeamPlan) {
  if (team.fate === "handed_over") {
    // In this order: after a crash in between they are still the only admin, so a repeat does both.
    await stopPlan(team.id, "at_period_end");
    await makeAdmin(team.id, team.next.userId);
  }
  if (team.fate === "deleted") {
    await settleStaleJobs({ workspaceId: team.id });
    await refuseWhileMaking(db, { workspaceId: team.id });
    await stopPlan(team.id, "now");
    await purgeFiles(team.id);
    await purgeRows(team.id);
    await removeTeam(team.id);
  }
}

/** In this order. The names are for the check script, which stops after each one. */
const STEPS = {
  async settle(userId: string) {
    await settleStaleJobs({ userId });
  },
  /** From here on every write by this person is refused. */
  async mark(userId: string) {
    await db.transaction(async (tx) => {
      await tx.orm.public.User.upsert({ create: { id: userId }, update: {} });
      // The update waits for any send by this person, so the look for their jobs below sees them.
      await tx.orm.public.User.where({ id: userId }).updateAll({ deletedAt: new Date() });
      await refuseWhileMaking(tx, { userId });
    });
  },
  pro: (userId: string) => stopPlan(userId, "now"),
  async teams(userId: string) {
    for (const team of await planTeams(userId)) await leaveTeam(team);
  },
  files: purgeFiles,
  rows: purgeRows,
  clerk: removeUser,
} satisfies Record<string, (userId: string) => Promise<void>>;

export type DeleteStep = keyof typeof STEPS;
export const DELETE_STEPS = Object.keys(STEPS) as DeleteStep[];

/** Thrown only by the check script's stopAfter. */
export class Stopped extends Error {}

export type DeleteAccountResult = { ok: true } | { ok: false; error: "still_making" };

/**
 * Deletes the account of the signed-in person, or carries on where an earlier try stopped. Throws when
 * a step fails. Their User row stays as a tombstone with only its id: team rows point at it, and it stops
 * a session token that is still valid from writing anything new.
 */
export async function deleteAccount(userId: string, stopAfter?: DeleteStep): Promise<DeleteAccountResult> {
  for (const step of DELETE_STEPS) {
    try {
      await STEPS[step](userId);
    } catch (error) {
      if (error instanceof StillMaking) return { ok: false, error: "still_making" };
      throw new Error(`Deleting an account stopped at "${step}": ${error instanceof Error ? error.message : "unknown error"}`);
    }
    if (step === stopAfter) throw new Stopped(step);
  }
  return { ok: true };
}
