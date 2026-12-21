import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";
import type { Caller } from "@/lib/data/types";

/**
 * Who is asking, and the workspace open in their session: their own account, or the team
 * they switched to. Call it on the first line of every page, async layout part, route handler
 * and server action. With no session it redirects to /sign-in and nothing after it runs
 * (prompts/03-auth.md, prompts/08-teams.md).
 */
export async function requireWorkspace(): Promise<Caller> {
  await connection();
  const { userId, orgId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  return { userId, workspaceId: orgId ?? userId };
}

/**
 * The same, or null when signed out. Only for public pages such as /pricing, which show more to
 * someone signed in. Everything else calls requireWorkspace().
 */
export async function getWorkspace(): Promise<Caller | null> {
  await connection();
  const { userId, orgId } = await auth();
  return userId ? { userId, workspaceId: orgId ?? userId } : null;
}
