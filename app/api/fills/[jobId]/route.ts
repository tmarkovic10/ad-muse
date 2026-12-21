import { after } from "next/server";
import { requireWorkspace } from "@/lib/auth";
import { getFillState } from "@/lib/data/studio";
import { isStale, recover } from "@/lib/jobs/run";

/**
 * The state of one 16:9 fill, which belongs to an ad and not to a message. Same shape as
 * /api/messages/[messageId]. Not yours and not found are the same 404.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/fills/[jobId]">) {
  const caller = await requireWorkspace();
  const { jobId } = await params;
  const fill = await getFillState(caller, jobId);
  if (!fill) return Response.json({ error: "not_found" }, { status: 404 });

  // A job whose server stopped is settled here, because nothing else is watching it.
  if (isStale(fill)) after(() => recover(caller, fill.id));

  return Response.json(
    { ads: [{ id: fill.id, status: fill.status }] },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
