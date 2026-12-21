import { Suspense, cache } from "react";
import { Box, Tag } from "lucide-react";
import { TopNav } from "@/components/ui/top-nav";
import { ChatSidebar } from "@/components/studio/chat-sidebar";
import { ChatsDrawer } from "@/components/studio/chats-drawer";
import { DrawerSkeleton, HeaderSkeleton, SidebarSkeleton } from "@/components/studio/skeletons";
import { AccountMenu } from "@/components/studio/account-menu";
import { StudioShell } from "@/components/studio/studio-shell";
import { requireWorkspace } from "@/lib/auth";
import { getUsage, listChats } from "@/lib/data/studio";
import { deleteChat } from "./actions";

// The layout itself stays synchronous so the frame renders at once. Each part that
// reads user data starts with requireWorkspace() and streams in behind its own Suspense.

/** One chat list per request, shared by the sidebar and the phone drawer. */
const loadChats = cache(async () => {
  const caller = await requireWorkspace();
  const { chats, hidden } = await listChats(caller);
  return { chats, hidden, now: new Date(), team: caller.workspaceId !== caller.userId };
});

const icon = { "aria-hidden": true, strokeWidth: 1.75 } as const;

async function Header() {
  const caller = await requireWorkspace();
  const usage = await getUsage(caller);
  return (
    <TopNav
      plan={usage.plan}
      left={usage.left}
      account={<AccountMenu variant="header" />}
      links={[
        { href: "/", label: "Studio", icon: <Box {...icon} />, active: true },
        { href: "/pricing", label: "Pricing", icon: <Tag {...icon} /> },
      ]}
    />
  );
}

async function Sidebar() {
  const props = await loadChats();
  return <ChatSidebar {...props} deleteChat={deleteChat} />;
}

async function Drawer() {
  const props = await loadChats();
  return <ChatsDrawer {...props} deleteChat={deleteChat} />;
}

export default function StudioLayout({ children }: LayoutProps<"/">) {
  return (
    <StudioShell
      header={
        <Suspense fallback={<HeaderSkeleton />}>
          <Header />
        </Suspense>
      }
      sidebar={
        <Suspense fallback={<SidebarSkeleton />}>
          <Sidebar />
        </Suspense>
      }
      mobileNav={
        <Suspense fallback={<DrawerSkeleton />}>
          <Drawer />
        </Suspense>
      }
    >
      {children}
    </StudioShell>
  );
}
