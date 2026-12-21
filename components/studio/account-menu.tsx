"use client";

import { Switcher, UIProvider } from "@clerk/nextjs/preview";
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
  return (
    <UIProvider localization={menuText} profile={{ organizationProfileProps: { afterLeaveOrganizationUrl: "/" } }}>
      <div className={cx("flex", sidebar ? ROW : AVATAR)}>
        <Switcher
          showTriggerLabel={sidebar}
          triggerBadge={false}
          afterSelectOrganizationUrl="/"
          afterSelectPersonalUrl="/"
          afterCreateOrganizationUrl="/"
          fallback={<span aria-hidden className={sidebar ? "block h-14 w-full rounded-md" : "block size-9 rounded-full bg-sand lg:size-12"} />}
        />
      </div>
    </UIProvider>
  );
}
