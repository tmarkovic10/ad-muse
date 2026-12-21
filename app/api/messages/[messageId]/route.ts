import { after } from "next/server";
import { requireWorkspace } from "@/lib/auth";
import { getAdStates } from "@/lib/data/studio";
import { isStale, recover } from "@/lib/jobs/run";

/**
 * The state of one message's ads. The chat asks every 2 s while one is being made, so it
 * returns only ids and statuses. Not yours and not found are the same 404.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/messages/[messageId]">) {
  const caller = await requireWorkspace();
  const { messageId } = await params;
  const ads = await getAdStates(caller, messageId);
  if (!ads) return Response.json({ error: "not_found" }, { status: 404 });

  // A job whose server stopped is settled here, because nothing else is watching it.
  const stale = ads.filter((ad) => isStale(ad));
  if (stale.length > 0) after(() => Promise.all(stale.map((ad) => recover(caller, ad.id))));

  return Response.json(
    { ads: ads.map(({ id, status }) => ({ id, status })) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
