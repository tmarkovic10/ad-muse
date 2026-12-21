// Removes images for good (prompts/12-profile.md). Deleting what is already gone counts as done, so
// every call can be repeated. Server only. Pass only ids read from rows the caller may delete.

import { z } from "zod";
import { withTimeout } from "@/lib/timeout";
import { cloudinaryClient } from "./config";

const TIMEOUT_MS = 30_000;
/** The most ids Cloudinary takes in one call. */
const MOST = 100;
/** Generated images arrive as public "upload" and are then made "authenticated", so one can be left as either. */
const TYPES = ["authenticated", "upload"] as const;

const Answer = z.object({ deleted: z.record(z.string(), z.string()), partial: z.boolean().optional(), next_cursor: z.string().optional() });
const Refusal = z.object({ error: z.object({ message: z.string() }) });

type Options = { type: (typeof TYPES)[number]; resource_type: "image"; invalidate: true; next_cursor?: string };

/** Repeats one delete until Cloudinary says nothing is left. The SDK's error carries the credentials, so only its reason is kept. */
async function deleteAll(call: (options: Options) => Promise<unknown>) {
  await Promise.all(
    TYPES.map(async (type) => {
      let next_cursor: string | undefined;
      do {
        let answer: unknown;
        try {
          answer = await withTimeout(call({ type, resource_type: "image", invalidate: true, ...(next_cursor && { next_cursor }) }), TIMEOUT_MS);
        } catch (error) {
          const known = Refusal.safeParse(error);
          throw new Error(`Cloudinary couldn't delete: ${known.success ? known.data.error.message : error instanceof Error ? error.message : "unknown error"}`);
        }
        const { partial, next_cursor: next } = Answer.parse(answer);
        if (partial && !next) throw new Error("Cloudinary deleted only some of the images.");
        next_cursor = next;
      } while (next_cursor);
    }),
  );
}

/** Deletes these images and everything drawn from them. Sample pictures aren't in Cloudinary. */
export async function deleteImages(publicIds: string[]): Promise<void> {
  const { cloudinary } = cloudinaryClient();
  const ids = publicIds.filter((id) => !id.startsWith("samples/"));
  for (let start = 0; start < ids.length; start += MOST) {
    const some = ids.slice(start, start + MOST);
    await deleteAll((options) => cloudinary.api.delete_resources(some, options));
  }
}

/** Deletes every photo uploaded to one account or team, also those never sent. */
export async function deleteUploads(folder: string): Promise<void> {
  // A prefix that is too short would match other people's files.
  if (!/^(users\/user_|teams\/org_)\w+\/uploads$/.test(folder)) throw new Error("Not an upload folder.");
  const { cloudinary } = cloudinaryClient();
  await deleteAll((options) => cloudinary.api.delete_resources_by_prefix(`${folder}/`, options));
}
