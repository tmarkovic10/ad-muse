import { connection } from "next/server";
import { SAMPLE_USER_ID } from "./data/sample";

/**
 * The signed in user's id. Call it on the first line of every page, layout,
 * route handler and server action.
 *
 * STUB until Clerk lands (prompts/02-studio.md): it always returns the sample user,
 * so there is no sign in and the app must not be deployed. With Clerk only this
 * body changes: read auth(), and redirect to /sign-in when there is no user.
 */
export async function requireUserId(): Promise<string> {
  await connection();
  return SAMPLE_USER_ID;
}
