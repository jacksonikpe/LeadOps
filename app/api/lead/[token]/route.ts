import { NextResponse } from "next/server";
import { db } from "@/src/db/client";
import { leads } from "@/src/db/schema";
import { ingestionPayloadSchema } from "@/src/features/leads/schemas/ingestion";
import { resolveToken } from "@/src/features/organizations/queries/resolveToken";
import { scoreLead } from "@/trigger/scoreLead";

/**
 * Public lead ingestion endpoint.
 *
 * Rule 1 (org isolation): org_id is resolved from the URL token via
 * resolveToken(), never from the request body.
 * Rule 2 (return immediately): this handler validates, inserts a pending lead,
 * and returns 200. It NEVER calls OpenAI inline — scoring runs in a Trigger.dev
 * task (wired in Phase E).
 * Rule 4 (immutable raw payload): the original parsed JSON body is stored
 * verbatim in leads.raw_payload and is never mutated.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  // 1. Read the raw body; keep a reference for immutable storage (rule 4).
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // 2. Validate. On failure, return 400 with the issues.
  const parsed = ingestionPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  // 3. Resolve the token to an org + active config. On miss, 404.
  const resolved = await resolveToken(token);
  if (!resolved) {
    return NextResponse.json({ error: "Unknown token" }, { status: 404 });
  }

  // 4. Insert a pending lead. raw_payload stores the original body untouched.
  const [lead] = await db
    .insert(leads)
    .values({
      orgId: resolved.orgId,
      configId: resolved.configId,
      name: parsed.data.name,
      email: parsed.data.email,
      message: parsed.data.message,
      rawPayload: rawBody,
      source: resolved.sourceName,
      status: "pending",
    })
    .returning({ id: leads.id });

  // 5. Enqueue async scoring. This is a quick dispatch to Trigger.dev, NOT an
  //    inline OpenAI call (rule 2) — the actual scoring runs in the worker.
  await scoreLead.trigger({ leadId: lead.id });

  // 6. Return immediately.
  return NextResponse.json({ id: lead.id, status: "pending" }, { status: 200 });
}
