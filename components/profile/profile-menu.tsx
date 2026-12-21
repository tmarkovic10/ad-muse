"use client";

import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import { CreditCard, LogOut, SlidersHorizontal, UserRound } from "lucide-react";
import { ManageButton } from "@/components/pricing/checkout-button";
import { Barcode } from "@/components/ui/barcode";
import { cx, focusRing } from "@/components/ui/cx";
import type { PaidPlan } from "@/lib/billing";
import { ClerkWindow } from "./clerk-window";

const icon = { "aria-hidden": true, strokeWidth: 1.75, className: "size-5.5 shrink-0" } as const;
const row = cx("flex h-12 w-full items-center gap-5 rounded-md px-6 text-left font-medium transition", focusRing);
const outlined = cx(row, "border border-ink hovered:bg-mint");

/** The page's menu. Plan & Billing and Account Settings open Clerk's windows. manage is the paid plan they may manage. */
export function ProfileMenu({ manage }: { manage: PaidPlan | null }) {
  const clerk = useClerk();
  const billing = (
    <>
      <CreditCard {...icon} />
      Plan &amp; Billing
    </>
  );
  return (
    <nav aria-label="Account" className="flex flex-col gap-3">
      <Link href="/profile" aria-current="page" className={cx(row, "bg-yellow")}>
        <UserRound {...icon} />
        Profile
      </Link>
      {manage ? (
        <ManageButton plan={manage}>
          <button type="button" className={outlined}>
            {billing}
          </button>
        </ManageButton>
      ) : (
        <Link href="/pricing" className={outlined}>
          {billing}
        </Link>
      )}
      <ClerkWindow className={outlined}>
        <SlidersHorizontal {...icon} />
        Account Settings
      </ClerkWindow>
      <button type="button" className={cx(outlined, "mt-6")} onClick={() => clerk.signOut({ redirectUrl: "/sign-in" })}>
        <LogOut {...icon} />
        Sign Out
      </button>
      <Barcode className="mt-6 h-5 opacity-40 max-lg:hidden" />
    </nav>
  );
}
