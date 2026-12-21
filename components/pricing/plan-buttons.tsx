import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { getWorkspace } from "@/lib/auth";
import { PLANS } from "@/lib/plans";

const NOTE = "mt-3 min-h-6 text-center text-sm text-ink-muted";

/** Free's button. Signed out it opens sign up, which is also what shows until the session is read. */
export function StartLink({ href = "/sign-up" }: { href?: "/" | "/sign-up" }) {
  return (
    <>
      <Link href={href} className={buttonClasses({ variant: "secondary", size: "lg", className: "w-full" })}>
        Get Started
      </Link>
      {/* An empty line, so the three buttons sit at the same height. */}
      <p aria-hidden className={`${NOTE} max-lg:hidden`} />
    </>
  );
}

/** The same button for whoever is asking: the studio when signed in. */
export async function SessionStartLink() {
  return <StartLink href={(await getWorkspace()) ? "/" : "/sign-up"} />;
}

/** Pro's and Team's button. Off until payments are connected. */
export function UpgradeButton({ plan }: { plan: "pro" | "team" }) {
  const noteId = `plan-${plan}-note`;
  const main = plan === "pro";
  return (
    <>
      <Button
        variant={main ? "action" : "secondary"}
        size="lg"
        disabled
        aria-describedby={noteId}
        className="relative w-full"
        iconRight={main ? <ArrowRight aria-hidden strokeWidth={1.75} className="absolute right-4 size-5" /> : undefined}
      >
        Upgrade to {PLANS[plan].name}
      </Button>
      <p id={noteId} className={NOTE}>
        Available soon
      </p>
    </>
  );
}
