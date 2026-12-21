import { NewAdForm } from "@/components/studio/new-ad-form";
import { requireUserId } from "@/lib/auth";
import { getUsage } from "@/lib/data/studio";
import { createUpload, sendPrompt } from "./actions";

/** Ads are made in after(), for up to 90 s plus the last calls. */
export const maxDuration = 150;

/** "/": a new chat. Upload a product photo, describe the ad, pick how many concepts, Generate. */
export default async function NewChatPage() {
  const userId = await requireUserId();
  const usage = await getUsage(userId);
  return <NewAdForm action={sendPrompt} createUpload={createUpload} maxConcepts={usage.maxVariations} />;
}
