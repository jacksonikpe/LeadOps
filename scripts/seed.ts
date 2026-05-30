/**
 * Seed script: bootstraps one org with an active config and an ingestion token
 * so the ingestion endpoint can be exercised end-to-end.
 *
 * Usage:
 *   CLERK_ORG_ID=org_xxx pnpm seed
 *   pnpm seed org_xxx
 *
 * Rule 1 (org isolation): every row written here carries the org_id; the printed
 * token is what later maps an inbound request back to this org.
 */
// Must be first: loads .env.local before the db client (imported below) reads
// DATABASE_URL at module-evaluation time. See scripts/load-env.ts.
import "./load-env";

import { randomBytes } from "node:crypto";
import { db } from "@/src/db/client";
import { configs, leadSources, organizations } from "@/src/db/schema";
import { DEFAULT_QUALIFIER_PROMPT } from "@/src/features/scoring/prompts/qualifier";

async function main() {
  const orgId = process.argv[2] ?? process.env.CLERK_ORG_ID;
  if (!orgId) {
    console.error(
      "Missing org id. Pass it as CLERK_ORG_ID=org_xxx or as the first argument.",
    );
    process.exit(1);
  }

  // 1. Organization (idempotent — re-running with the same id is a no-op).
  await db
    .insert(organizations)
    .values({ id: orgId, name: "Seed Org" })
    .onConflictDoNothing();

  // 2. Active config for this org (shadow mode, generic prompt).
  const [cfg] = await db
    .insert(configs)
    .values({
      orgId,
      prompt: DEFAULT_QUALIFIER_PROMPT,
      mode: "shadow",
    })
    .returning({ id: configs.id });

  // 3. Lead source with a generated random token.
  const token = randomBytes(24).toString("hex");
  await db.insert(leadSources).values({
    orgId,
    token,
    sourceName: "test",
  });

  console.log(`Seeded org ${orgId}`);
  console.log(`  config: ${cfg.id} (mode: shadow)`);
  console.log(`  token:  ${token}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
