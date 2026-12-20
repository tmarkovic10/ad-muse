import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";

/**
 * The signed in user's Clerk id. Call it on the first line of every page, async
 * layout part, route handler and server action. With no session it redirects to
 * /sign-in and nothing after it runs (prompts/03-auth.md).
 */
export async function requireUserId(): Promise<string> {
  await connection();
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  return userId;
}
