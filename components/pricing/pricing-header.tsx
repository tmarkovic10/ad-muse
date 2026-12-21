import { Box, Tag } from "lucide-react";
import { AccountMenu } from "@/components/studio/account-menu";
import { TopNav } from "@/components/ui/top-nav";
import { getWorkspace } from "@/lib/auth";
import { getUsage } from "@/lib/data/studio";
import type { Caller } from "@/lib/data/types";

const icon = { "aria-hidden": true, strokeWidth: 1.75 } as const;

/** Generations left, or undefined when they can't be read. Prices still show without them. */
async function creditsLeft(caller: Caller) {
  try {
    const usage = await getUsage(caller);
    return Math.max(usage.limit - usage.used, 0);
  } catch (error) {
    console.error("Couldn't read usage for the pricing page:", error instanceof Error ? error.message : "unknown error");
    return undefined;
  }
}

/** The app header on a public page: credits and the account menu only when signed in. */
export async function PricingHeader() {
  const caller = await getWorkspace();
  return (
    <TopNav
      credits={caller ? await creditsLeft(caller) : undefined}
      account={caller ? <AccountMenu variant="header" /> : undefined}
      links={[
        { href: "/", label: "Studio", icon: <Box {...icon} /> },
        { href: "/pricing", label: "Pricing", icon: <Tag {...icon} />, active: true },
      ]}
    />
  );
}
