"use client";

import Link from "next/link";
import { useState } from "react";
import { PanelLeft, Plus } from "lucide-react";
import type { ChatSummary } from "@/lib/data/types";
import { Button, buttonClasses } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { ChatSidebar } from "./chat-sidebar";
import type { DeleteChatAction } from "./form-state";

type ChatsDrawerProps = {
  chats: ChatSummary[];
  hidden?: number;
  now: Date;
  team?: boolean;
  deleteChat: DeleteChatAction;
};

/** Below xl: a "Chats" button that opens the sidebar in a sheet, and New chat. */
export function ChatsDrawer({ chats, hidden, now, team, deleteChat }: ChatsDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center justify-between gap-3 xl:hidden">
      <Button
        variant="secondary"
        size="sm"
        icon={<PanelLeft aria-hidden strokeWidth={1.75} className="size-4" />}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        Chats
      </Button>
      <Link href="/" className={buttonClasses({ variant: "ghost", size: "sm" })}>
        <Plus aria-hidden strokeWidth={1.75} className="size-4" />
        New chat
      </Link>
      <Sheet open={open} onOpenChange={setOpen} title="Chats">
        <ChatSidebar chats={chats} hidden={hidden} now={now} team={team} deleteChat={deleteChat} onNavigate={() => setOpen(false)} />
      </Sheet>
    </div>
  );
}
