import Link from "next/link";
import { focusRing, cx } from "@/components/ui/cx";
import type { Usage } from "@/lib/data/types";
import { limitText } from "@/lib/limit-text";

type UsageNoticeProps = {
  usage: Usage;
  /** What the next request costs. */
  cost: number;
  id?: string;
};

/** Says why nothing can be made, and links to the plans. Draws nothing while enough is left. The server decides either way. */
export function UsageNotice({ usage, cost, id }: UsageNoticeProps) {
  if (usage.left >= cost) return null;
  return (
    <p id={id} className="rounded-md bg-sand px-4 py-3 text-sm">
      {limitText(usage.plan)}{" "}
      <Link href="/pricing" className={cx("rounded-sm font-medium underline underline-offset-4", focusRing)}>
        See plans
      </Link>
    </p>
  );
}
