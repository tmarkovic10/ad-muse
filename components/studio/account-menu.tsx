"use client";

import { UserButton } from "@clerk/nextjs";
import { accountMenuAppearance } from "@/components/auth/appearance";

type AccountMenuProps = {
  /** "sidebar" shows the name beside the avatar. "header" is the avatar alone. */
  variant: "sidebar" | "header";
};

/**
 * Clerk's account menu: the user's name and email, Manage account (Clerk's profile
 * window) and Sign out, which lands on /sign-in.
 */
export function AccountMenu({ variant }: AccountMenuProps) {
  const sidebar = variant === "sidebar";
  return (
    <UserButton
      showName={sidebar}
      appearance={{
        elements: {
          ...accountMenuAppearance.elements,
          rootBox: sidebar ? "flex w-full" : "flex",
          userButtonTrigger: sidebar
            ? "w-full justify-start rounded-md px-2 py-2 hovered:bg-sand focus:shadow-none focus-visible:shadow-glow"
            : accountMenuAppearance.elements.userButtonTrigger,
          userButtonBox: sidebar ? "flex-row-reverse gap-3" : "",
          userButtonOuterIdentifier: "p-0 font-sans text-base font-medium text-ink",
          avatarBox: sidebar ? "size-10" : "size-9 lg:size-12",
        },
      }}
    />
  );
}
