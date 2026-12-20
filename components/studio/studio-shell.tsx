import type { ReactNode } from "react";
import { StudioPanel } from "./studio-panel";

type StudioShellProps = {
  header: ReactNode;
  /** The chats column on extra large screens (1280 px and up). */
  sidebar: ReactNode;
  /** The Chats button and drawer below 1280 px. */
  mobileNav: ReactNode;
  children: ReactNode;
};

/**
 * The studio frame. On large screens it fills the window and each column scrolls
 * on its own. Smaller screens scroll as one page.
 */
export function StudioShell({ header, sidebar, mobileNav, children }: StudioShellProps) {
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-4 p-4 md:p-6 lg:h-dvh lg:max-h-dvh">
      {header}
      {mobileNav}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,332px)_minmax(0,1fr)]">
        <StudioPanel aria-label="Recent chats" className="hidden xl:block">
          {sidebar}
        </StudioPanel>
        <main className="min-h-0 min-w-0">{children}</main>
      </div>
    </div>
  );
}
