"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import { PortalProvider, Switcher, UIProvider } from "@clerk/nextjs/preview";
import { cx } from "@/components/ui/cx";
import { menuText } from "@/components/auth/team-text";

type AccountMenuProps = {
  /** "sidebar" shows the open account's name beside the avatar. "header" is the avatar alone. */
  variant: "sidebar" | "header";
};

/** The class name is Clerk's stable one. Its avatar has one size, so the header scales the whole button to match the bell beside it. */
const ROW = "w-full [&_.cl-switcher-trigger]:w-full [&_.cl-switcher-trigger]:justify-start";
const AVATAR = "shrink-0 lg:[zoom:1.5]";

/**
 * Clerk's account menu: switch between personal and your teams, accept invitations, create a team,
 * invite people, Settings and Sign out. It is a preview component, pinned with @clerk/nextjs
 * (prompts/08-teams.md). Switching lands on "/", because the open chat belongs to the other account.
 */
export function AccountMenu({ variant }: AccountMenuProps) {
  const sidebar = variant === "sidebar";
  // Set once this is on the page, so only in the browser. Clerk's provider reads the clock, which cuts a prerender short.
  const [row, setRow] = useState<HTMLElement | null>(null);
  const placeholder = (
    <span aria-hidden className={sidebar ? "block h-14 w-full rounded-md" : "block size-8 rounded-full bg-sand"} />
  );
  return (
    <div ref={setRow} className={cx("flex", sidebar ? ROW : AVATAR)}>
      {row ? (
        <UIProvider localization={menuText} profile={{ organizationProfileProps: { afterLeaveOrganizationUrl: "/" } }}>
          {/* A modal <dialog> covers everything outside it, so in the phone drawer the menu has to open inside it. */}
          <PortalProvider container={row.closest("dialog") ?? document.body}>
            <Switcher
              showTriggerLabel={sidebar}
              triggerBadge={false}
              customMenuItems={[{ id: "profile", label: "Profile", icon: <UserRound aria-hidden strokeWidth={1.75} />, href: "/profile" }]}
              menuItemOrder={["profile", "settings", "inviteMembers"]}
              afterSelectOrganizationUrl="/"
              afterSelectPersonalUrl="/"
              afterCreateOrganizationUrl="/"
              fallback={placeholder}
            />
          </PortalProvider>
        </UIProvider>
      ) : (
        placeholder
      )}
    </div>
  );
}
