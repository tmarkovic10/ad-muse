import { notFound } from "next/navigation";
import { StudioChat } from "@/components/studio/studio-chat";
import { requireWorkspace } from "@/lib/auth";
import { getChat } from "@/lib/data/studio";
import { retryAd, selectAd, sendPrompt } from "../../actions";

/** Ads are made in after(), for up to 90 s plus the last calls. */
export const maxDuration = 150;

/** "/chat/[chatId]": one chat. Not yours and not found are the same 404. */
export default async function ChatPage({ params }: PageProps<"/chat/[chatId]">) {
  const caller = await requireWorkspace();
  const { chatId } = await params;
  const chat = await getChat(caller, chatId);
  if (!chat) notFound();
  return <StudioChat key={chat.id} chat={chat} action={sendPrompt} retry={retryAd} selectAd={selectAd} />;
}
