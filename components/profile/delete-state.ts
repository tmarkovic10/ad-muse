// The contract between the Delete account dialog and its server action.

/** What the person types to confirm. The server checks it too. */
export const DELETE_WORDS = "delete my account";

export type DeleteAccountState = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

export type DeleteAccountAction = (state: DeleteAccountState, formData: FormData) => Promise<DeleteAccountState>;
