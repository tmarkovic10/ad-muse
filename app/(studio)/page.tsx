import { NewAdForm } from "@/components/studio/new-ad-form";
import { requireUserId } from "@/lib/auth";
import { getUsage } from "@/lib/data/studio";
import { sendPrompt } from "./actions";

/** "/": a new chat. Upload a product photo, describe the ad, pick how many concepts, Generate. */
export default async function NewChatPage() {
  const userId = await requireUserId();
  const usage = await getUsage(userId);
  return <NewAdForm action={sendPrompt} maxConcepts={usage.maxVariations} />;
}
