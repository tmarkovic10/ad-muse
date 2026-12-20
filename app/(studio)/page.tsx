import { NewAdForm } from "@/components/studio/new-ad-form";
import { requireUserId } from "@/lib/auth";
import { sendPrompt } from "./actions";

/** "/": a new chat. Upload a product photo, describe the ad, Generate. */
export default async function NewChatPage() {
  await requireUserId();
  return <NewAdForm action={sendPrompt} />;
}
