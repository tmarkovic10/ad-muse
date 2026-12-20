import { StudioPanel } from "./studio-panel";

const block = "animate-pulse rounded-md bg-sand";

/** Stands in for the header while credits load. Same height as TopNav. */
export function HeaderSkeleton() {
  return <div aria-hidden className="h-30 rounded-xl border border-line lg:h-19" />;
}

/** Stands in for the chat list. */
export function SidebarSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-5">
      <div className="h-10 animate-pulse rounded-full bg-mint" />
      <div className="h-4 w-20 animate-pulse rounded-sm bg-sand" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className={`${block} size-16`} />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-3/4 animate-pulse rounded-sm bg-sand" />
            <div className="h-3 w-1/3 animate-pulse rounded-sm bg-sand" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Stands in for the Chats button row below large screens. */
export function DrawerSkeleton() {
  return <div aria-hidden className="h-9 xl:hidden" />;
}

/** Stands in for a chat: the conversation and the preview. */
export function ChatSkeleton() {
  return (
    <div role="status" aria-label="Loading chat" className="grid gap-4 md:grid-cols-2 lg:h-full lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <StudioPanel className="lg:h-full">
        <div className="h-8 w-56 animate-pulse rounded-full bg-sand" />
        <div className="flex flex-1 flex-col gap-5 py-5">
          {[70, 90, 60].map((width) => (
            <div key={width} className="flex gap-4">
              <div className="size-10 shrink-0 animate-pulse rounded-full bg-sand" />
              <div className={`${block} h-16`} style={{ width: `${width}%` }} />
            </div>
          ))}
        </div>
        <div className="h-12 animate-pulse rounded-full bg-sand" />
      </StudioPanel>
      <StudioPanel className="max-md:order-first lg:h-full">
        <div className={`${block} aspect-[4/5] w-full rounded-lg`} />
      </StudioPanel>
    </div>
  );
}
