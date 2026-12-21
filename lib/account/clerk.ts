// What Clerk knows about a person: who they are, what they pay for and their teams (prompts/12-profile.md).
// Nothing here is stored. Server only. Pass only the session's userId and ids Clerk listed for it.

import { createClerkClient } from "@clerk/nextjs/server";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { z } from "zod";
import { initialsOf } from "@/lib/data/authors";
import { withTimeout } from "@/lib/timeout";

/** Showing a page can do without Clerk's answer. Deleting can't, so it waits longer. */
const READ_MS = 3_000;
const WRITE_MS = 10_000;
const PAGE = 100;

/** Not clerkClient(), which needs a request, so the check script can use this too. */
const clerk = () => createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });

const isGone = (error: unknown) => isClerkAPIResponseError(error) && error.status === 404;

/** Does something that may already be done: "not found" is fine. */
async function unlessGone(work: Promise<unknown>): Promise<void> {
  try {
    await withTimeout(work, WRITE_MS);
  } catch (error) {
    if (!isGone(error)) throw error;
  }
}

const Person = z.object({
  fullName: z.string().nullable(),
  primaryEmailAddress: z.object({ emailAddress: z.string() }).nullable(),
  hasImage: z.boolean(),
  imageUrl: z.string(),
  passwordEnabled: z.boolean(),
  createdAt: z.number(),
  externalAccounts: z.array(z.object({ id: z.string(), provider: z.string() })),
});

export type Profile = {
  name: string;
  email: string;
  initials: string;
  /** Null when they have no photo of their own. */
  photo: string | null;
  hasPassword: boolean;
  memberSince: Date;
  /** For example "Google". */
  connected: { id: string; name: string }[];
};

function providerName(provider: string) {
  const word = provider.replace(/^oauth_/, "").replaceAll("_", " ");
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** Null once their Clerk user is gone: the page is read once more while a deleted account is signed out. */
export async function readProfile(userId: string): Promise<Profile | null> {
  const answer = await withTimeout(clerk().users.getUser(userId), WRITE_MS).catch((error: unknown) => {
    if (isGone(error)) return null;
    throw error;
  });
  if (!answer) return null;
  const user = Person.parse(answer);
  const email = user.primaryEmailAddress?.emailAddress ?? "";
  const name = user.fullName?.trim() || email;
  return {
    name,
    email,
    initials: initialsOf(name),
    photo: user.hasImage ? user.imageUrl : null,
    hasPassword: user.passwordEnabled,
    memberSince: new Date(user.createdAt),
    connected: user.externalAccounts.map(({ id, provider }) => ({ id, name: providerName(provider) })),
  };
}

const Subscription = z.object({
  subscriptionItems: z.array(
    z.object({
      id: z.string(),
      status: z.string(),
      periodEnd: z.number().nullable(),
      canceledAt: z.number().nullable(),
      plan: z.object({ isDefault: z.boolean() }).nullable(),
    }),
  ),
});

/** The paid plan a person or a team is on. Null when there is none. "org_" and "user_" ids say which. */
async function paidItem(payerId: string, ms: number) {
  const { billing } = clerk();
  try {
    const answer = await withTimeout(
      payerId.startsWith("org_") ? billing.getOrganizationBillingSubscription(payerId) : billing.getUserBillingSubscription(payerId),
      ms,
    );
    const { subscriptionItems } = Subscription.parse(answer);
    // The free default plan is an item too, also as "upcoming" after a cancelled one.
    return subscriptionItems.find((item) => item.status !== "ended" && !item.plan?.isDefault) ?? null;
  } catch (error) {
    if (isGone(error)) return null;
    throw error;
  }
}

export type BillingDate = { kind: "renews" | "ends"; date: Date };

/** When the open account's plan is next paid for, or ends. Null when Clerk can't say. */
export async function readBillingDate(workspaceId: string): Promise<BillingDate | null> {
  try {
    const item = await paidItem(workspaceId, READ_MS);
    if (!item?.periodEnd) return null;
    return { kind: item.canceledAt ? "ends" : "renews", date: new Date(item.periodEnd) };
  } catch (error) {
    console.error("Clerk couldn't say when a plan renews:", error instanceof Error ? error.message : "unknown error");
    return null;
  }
}

/** Stops a paid plan, now or at the end of the month it is paid to. One that is already cancelled never charges again. */
export async function stopPlan(payerId: string, when: "now" | "at_period_end"): Promise<void> {
  const item = await paidItem(payerId, WRITE_MS);
  if (!item || (item.canceledAt && when === "at_period_end")) return;
  await unlessGone(clerk().billing.cancelSubscriptionItem(item.id, { endNow: when === "now" }));
}

const isAdminRole = (role: string) => role === "org:admin";

export type Team = { id: string; name: string; isAdmin: boolean };

/** Every team the person is in. None once their Clerk user is gone, which a repeated delete can find. */
export async function listTeams(userId: string): Promise<Team[]> {
  const teams: Team[] = [];
  try {
    for (let offset = 0; ; offset += PAGE) {
      const { data } = await withTimeout(clerk().users.getOrganizationMembershipList({ userId, limit: PAGE, offset }), WRITE_MS);
      teams.push(...data.map(({ organization, role }) => ({ id: organization.id, name: organization.name, isAdmin: isAdminRole(role) })));
      if (data.length < PAGE) return teams;
    }
  } catch (error) {
    if (isGone(error)) return [];
    throw error;
  }
}

/** The open team's name, or null when Clerk can't say. */
export async function readTeamName(teamId: string): Promise<string | null> {
  try {
    return (await withTimeout(clerk().organizations.getOrganization({ organizationId: teamId }), READ_MS)).name;
  } catch (error) {
    console.error("Clerk couldn't name a team:", error instanceof Error ? error.message : "unknown error");
    return null;
  }
}

export type TeamMember = { userId: string; name: string; isAdmin: boolean; joinedAt: number };

/** A team's members, the longest-standing first. */
export async function listMembers(teamId: string): Promise<TeamMember[]> {
  const members: TeamMember[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data } = await withTimeout(
      clerk().organizations.getOrganizationMembershipList({ organizationId: teamId, limit: PAGE, offset, orderBy: "+created_at" }),
      WRITE_MS,
    );
    for (const { publicUserData, role, createdAt } of data) {
      // Skipping one could make a shared team look like it has one member, and delete it.
      if (!publicUserData) throw new Error("Clerk listed a member without an id.");
      const { firstName, lastName, identifier, userId } = publicUserData;
      members.push({ userId, name: [firstName, lastName].filter(Boolean).join(" ") || identifier, isAdmin: isAdminRole(role), joinedAt: createdAt });
    }
    if (data.length < PAGE) return members.sort((a, b) => a.joinedAt - b.joinedAt);
  }
}

export async function makeAdmin(teamId: string, userId: string): Promise<void> {
  await withTimeout(clerk().organizations.updateOrganizationMembership({ organizationId: teamId, userId, role: "org:admin" }), WRITE_MS);
}

export const removeTeam = (teamId: string) => unlessGone(clerk().organizations.deleteOrganization(teamId));

export const removeUser = (userId: string) => unlessGone(clerk().users.deleteUser(userId));
