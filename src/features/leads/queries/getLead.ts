import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/src/db/client";
import { leads } from "@/src/db/schema";

/**
 * Loads one lead for the detail page.
 *
 * Rule 1 (org isolation): the WHERE clause filters by BOTH id AND org_id, so an
 * org can never load another org's lead by guessing the URL — the row simply
 * isn't returned. A malformed (non-uuid) id also returns null instead of
 * letting Postgres throw, so bad URLs render not-found rather than 500.
 */
export async function getLead(orgId: string, id: string) {
  if (!z.uuid().safeParse(id).success) {
    return null;
  }

  const [lead] = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, id), eq(leads.orgId, orgId)))
    .limit(1);

  return lead ?? null;
}

export type LeadDetail = NonNullable<Awaited<ReturnType<typeof getLead>>>;
