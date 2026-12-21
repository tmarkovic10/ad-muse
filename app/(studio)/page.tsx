import { NewAdForm } from "@/components/studio/new-ad-form";
import { requireWorkspace } from "@/lib/auth";
import { getUsage } from "@/lib/data/studio";
import { createUpload, sendPrompt } from "./actions";

/** Ads are made in after(), for up to 90 s plus the last calls. */
export const maxDuration = 150;

/** "/": a new chat. Upload a product photo, describe the ad, pick how many concepts, Generate. */
export default async function NewChatPage() {
  const caller = await requireWorkspace();
  const usage = await getUsage(caller);
  // A draft belongs to the account it was started in, so switching starts a new form.
  return (
    <NewAdForm
      key={caller.workspaceId}
      workspaceId={caller.workspaceId}
      action={sendPrompt}
      createUpload={createUpload}
      maxConcepts={usage.maxVariations}
    />
  );
}
