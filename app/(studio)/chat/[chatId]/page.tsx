import { notFound } from "next/navigation";
import { OlderChat } from "@/components/studio/older-chat";
import { StudioChat } from "@/components/studio/studio-chat";
import { requireWorkspace } from "@/lib/auth";
import { withSenders } from "@/lib/data/authors";
import { getChat, getUsage } from "@/lib/data/studio";
import { extendAd, retryAd, selectAd, sendPrompt, setHeadline } from "../../actions";

/** Ads are made in after(), for up to 90 s plus the last calls. */
export const maxDuration = 150;

/** "/chat/[chatId]": one chat. Not in the open account and not found are the same 404. */
export default async function ChatPage({ params }: PageProps<"/chat/[chatId]">) {
  const caller = await requireWorkspace();
  const { chatId } = await params;
  const [chat, usage] = await Promise.all([getChat(caller, chatId), getUsage(caller)]);
  if (!chat) notFound();
  if (chat === "older") return <OlderChat team={caller.workspaceId !== caller.userId} />;
  return (
    <StudioChat
      key={chat.id}
      chat={await withSenders(caller, chat)}
      usage={usage}
      action={sendPrompt}
      retry={retryAd}
      selectAd={selectAd}
      setHeadline={setHeadline}
      extendAd={extendAd}
    />
  );
}
