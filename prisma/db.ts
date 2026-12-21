// The one Prisma client (AGENTS.md: "There is one client, in prisma/db.ts").
// Queries live in lib/data/ and every one of them takes the session's Caller and filters by workspaceId.

import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./contract.d";
import contractJson from "./contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

function createDb() {
  return postgres({ contract, url: process.env["DATABASE_URL"] });
}

// Hot reload re-runs this module. Keeping the client on globalThis stops every
// reload from opening a new connection pool (AGENTS.md, Known gotchas).
const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createDb> };

export const db = globalForDb.db ?? createDb();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;
