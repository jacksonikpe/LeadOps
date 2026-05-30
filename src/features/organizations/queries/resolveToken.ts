import { and, desc, eq } from "drizzle-orm";
import { db } from "@/src/db/client";
import { configs, leadSources } from "@/src/db/schema";

export interface ResolvedToken {
  orgId: string;
  configId: string;
  sourceName: string;
  mode: "shadow" | "active";
}

/**
 * Resolves an ingestion token to its owning org and that org's active config.
 *
 * This is the only place `org_id` enters the ingestion path — it comes from the
 * URL token (lead_sources.token), never from the request body (rule 1).
 *
 * Phase 1 has no prompt versioning, so "active config" is simply the most
 * recently created config row for the org.
 */
export async function resolveToken(
  token: string,
): Promise<ResolvedToken | null> {
  const source = await db
    .select({
      orgId: leadSources.orgId,
      sourceName: leadSources.sourceName,
    })
    .from(leadSources)
    .where(eq(leadSources.token, token))
    .limit(1);

  if (source.length === 0) {
    return null;
  }

  const { orgId, sourceName } = source[0];

  const config = await db
    .select({ configId: configs.id, mode: configs.mode })
    .from(configs)
    .where(eq(configs.orgId, orgId))
    .orderBy(desc(configs.createdAt))
    .limit(1);

  if (config.length === 0) {
    return null;
  }

  return {
    orgId,
    configId: config[0].configId,
    sourceName,
    mode: config[0].mode,
  };
}
