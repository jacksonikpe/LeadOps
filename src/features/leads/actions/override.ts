"use server";

import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/src/db/client";
import { leads } from "@/src/db/schema";

const overrideSchema = z.object({
  leadId: z.uuid(),
  value: z.enum(["qualified", "rejected"]),
});

export type OverrideInput = z.infer<typeof overrideSchema>;

/**
 * Manual override of a lead's status by a dashboard user.
 *
 * Rule 6 (overrides never overwrite AI output): this sets `overridden`,
 * `overrideValue`, and `status`, but deliberately leaves `score`, `confidence`,
 * and `reasoning` untouched.
 *
 * Rule 1 (org isolation): orgId comes from the Clerk session, and the UPDATE
 * filters by BOTH id AND org_id — a user can never override another org's lead.
 * Server Actions are reachable by direct POST, so this auth + scope check runs
 * inside the action itself, not just in the UI.
 */
export async function overrideLead(input: OverrideInput): Promise<void> {
  const { orgId } = await auth();
  if (!orgId) {
    throw new Error("No active organization");
  }

  const { leadId, value } = overrideSchema.parse(input);

  const updated = await db
    .update(leads)
    .set({
      overridden: true,
      overrideValue: value,
      status: value,
    })
    .where(and(eq(leads.id, leadId), eq(leads.orgId, orgId)))
    .returning({ id: leads.id });

  // Empty result means the lead doesn't exist OR belongs to another org. Treat
  // both the same so we never leak whether an id exists in another tenant.
  if (updated.length === 0) {
    throw new Error("Lead not found");
  }

  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);
}
