import { task } from "@trigger.dev/sdk/v3";
import { eq } from "drizzle-orm";
import { db } from "@/src/db/client";
import { leads, configs } from "@/src/db/schema";
import { scoreLead as scoreLeadWithAI } from "@/src/features/scoring/openai";

/**
 * Async lead scoring task (Phase E, step E.4).
 *
 * Triggered by the ingestion endpoint after a pending lead is inserted. This is
 * the only place OpenAI is called (rule 2). On any error it throws and lets
 * Trigger.dev retry per the defaults in trigger.config.ts.
 */
export const scoreLead = task({
  id: "score-lead",
  run: async (payload: { leadId: string }) => {
    const { leadId } = payload;

    // Load the lead together with its org's config (prompt + mode). We look the
    // lead up by primary key and join to its OWN config_id, so this read is
    // inherently single-tenant — there is no cross-org path here (rule 1).
    const [row] = await db
      .select({
        name: leads.name,
        email: leads.email,
        message: leads.message,
        prompt: configs.prompt,
        mode: configs.mode,
      })
      .from(leads)
      .innerJoin(configs, eq(configs.id, leads.configId))
      .where(eq(leads.id, leadId))
      .limit(1);

    if (!row) {
      throw new Error(`Lead ${leadId} not found`);
    }

    // Call OpenAI. Throws (→ retry) if the model returns invalid JSON or omits
    // reasoning (rule 5).
    const result = await scoreLeadWithAI({
      prompt: row.prompt,
      name: row.name,
      email: row.email,
      message: row.message,
    });

    // Status logic (architecture.md): low confidence always routes to review,
    // otherwise a score over 70 qualifies, else rejected.
    let status: "qualified" | "rejected" | "review";
    if (result.confidence === "low") {
      status = "review";
    } else if (result.score > 70) {
      status = "qualified";
    } else {
      status = "rejected";
    }

    // Shadow-mode enforcement (rule 3). The score, reasoning, and status are
    // ALWAYS stored. External side effects (notifications, CRM push, routing)
    // must be gated on mode === "active". Phase 1 has no side effects yet, but
    // the gate exists from day one so the worker is correct as features land.
    if (row.mode === "active") {
      // TODO (Phase 2+): fire notifications / routing here.
    }

    await db
      .update(leads)
      .set({
        score: result.score,
        confidence: result.confidence,
        reasoning: result.reasoning,
        status,
        processedAt: new Date(),
      })
      .where(eq(leads.id, leadId));

    return {
      leadId,
      status,
      score: result.score,
      confidence: result.confidence,
      mode: row.mode,
    };
  },
});
