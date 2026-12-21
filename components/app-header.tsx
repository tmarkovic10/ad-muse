import { Box, Tag } from "lucide-react";
import { AccountMenu } from "@/components/studio/account-menu";
import { TopNav } from "@/components/ui/top-nav";
import { getUsage } from "@/lib/data/studio";
import type { Member } from "@/lib/data/types";

const icon = { "aria-hidden": true, strokeWidth: 1.75 } as const;

/** Generations left, or undefined when they can't be read. The page still shows without them. */
async function generationsLeft(caller: Member) {
  try {
    return (await getUsage(caller)).left;
  } catch (error) {
    console.error("Couldn't read usage for the header:", error instanceof Error ? error.message : "unknown error");
    return undefined;
  }
}

type AppHeaderProps = {
  /** Null when signed out, which only the public pricing page allows. */
  caller: Member | null;
  active?: "pricing";
};

/** The app header outside the studio: the plan, generations left and the account menu only when signed in. */
export async function AppHeader({ caller, active }: AppHeaderProps) {
  return (
    <TopNav
      plan={caller?.plan}
      left={caller ? await generationsLeft(caller) : undefined}
      account={caller ? <AccountMenu variant="header" /> : undefined}
      links={[
        { href: "/", label: "Studio", icon: <Box {...icon} /> },
        { href: "/pricing", label: "Pricing", icon: <Tag {...icon} />, active: active === "pricing" },
      ]}
    />
  );
}
