"use server";

import { DELETE_WORDS, type DeleteAccountState } from "@/components/profile/delete-state";
import { deleteAccount } from "@/lib/account/delete";
import { requireWorkspace } from "@/lib/auth";

/**
 * Deletes the signed-in person's account. It takes no id, only the words they typed. After a failure
 * they are still signed in, and pressing Delete again carries on (prompts/12-profile.md).
 */
export async function deleteMyAccount(_previous: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  const { userId } = await requireWorkspace();
  const words = formData.get("words");
  if (typeof words !== "string" || words.trim().toLowerCase() !== DELETE_WORDS) {
    return { status: "error", message: `Type "${DELETE_WORDS}" to confirm.` };
  }
  try {
    const result = await deleteAccount(userId);
    if (!result.ok) return { status: "error", message: "An ad is still being made. Try again in a minute. Nothing more is deleted until then." };
    return { status: "done" };
  } catch (error) {
    console.error(error instanceof Error ? error.message : "An account wasn't fully deleted.");
    return { status: "error", message: "Couldn't finish deleting your account. Press Delete account again to carry on." };
  }
}
