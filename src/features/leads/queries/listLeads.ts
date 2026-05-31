import { desc, eq } from "drizzle-orm";
import { db } from "@/src/db/client";
import { leads } from "@/src/db/schema";

/**
 * Lists a single org's leads for the dashboard, newest first, capped at 100
 * (Phase 1 has no pagination).
 *
 * Rule 1 (org isolation): EVERY query in this file filters by org_id. The
 * caller resolves orgId from the Clerk session (auth()), never from input.
 */
export async function listLeads(orgId: string) {
  return db
    .select({
      id: leads.id,
      name: leads.name,
      email: leads.email,
      score: leads.score,
      confidence: leads.confidence,
      status: leads.status,
      overridden: leads.overridden,
      overrideValue: leads.overrideValue,
      createdAt: leads.createdAt,
    })
    .from(leads)
    .where(eq(leads.orgId, orgId))
    .orderBy(desc(leads.createdAt))
    .limit(100);
}

export type LeadListItem = Awaited<ReturnType<typeof listLeads>>[number];
