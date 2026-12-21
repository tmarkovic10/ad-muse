import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";
import type { Member } from "@/lib/data/types";
import { planOf } from "@/lib/entitlements";

/**
 * Who is asking, the workspace open in their session (their own account, or the team
 * they switched to), and that workspace's plan. Call it on the first line of every page, async layout part, route handler
 * and server action. isAdmin is true for an admin of the open team. With no session it redirects to /sign-in and nothing after it runs
 * (prompts/03-auth.md, prompts/08-teams.md, prompts/11-billing.md).
 */
export async function requireWorkspace(): Promise<Member & { isAdmin: boolean }> {
  await connection();
  const { userId, orgId, orgRole, has, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  return { userId, workspaceId: orgId ?? userId, plan: planOf({ orgId, has }), isAdmin: orgRole === "org:admin" };
}

/**
 * The same, or null when signed out. Only for public pages such as /pricing, which show more to
 * someone signed in. isAdmin says whether they may buy for the open team. Clerk checks that again at checkout.
 * Everything else calls requireWorkspace().
 */
export async function getWorkspace(): Promise<(Member & { isAdmin: boolean }) | null> {
  await connection();
  const { userId, orgId, orgRole, has } = await auth();
  if (!userId) return null;
  return { userId, workspaceId: orgId ?? userId, plan: planOf({ orgId, has }), isAdmin: orgRole === "org:admin" };
}
