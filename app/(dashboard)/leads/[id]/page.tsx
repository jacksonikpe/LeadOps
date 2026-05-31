import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getLead } from "@/src/features/leads/queries/getLead";
import { OverrideButtons } from "@/src/features/leads/components/OverrideButtons";
import { StatusPill, NeedsReviewBadge } from "@/src/components/ui/StatusPill";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // orgId from the session; getLead filters by BOTH id and orgId (rule 1), so a
  // lead from another org reads as not-found even with a guessed URL.
  const { orgId } = await auth();
  if (!orgId) return null;

  const lead = await getLead(orgId, id);
  if (!lead) {
    notFound();
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href="/leads"
          className="text-sm opacity-70 underline-offset-2 hover:underline"
        >
          ← Back to leads
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">{lead.name ?? "Unnamed lead"}</h1>
          <StatusPill status={lead.status} />
          {lead.confidence === "low" && <NeedsReviewBadge />}
        </div>
        {lead.email && <p className="text-sm opacity-70">{lead.email}</p>}
      </div>

      {/* Score summary */}
      <dl className="grid grid-cols-3 gap-4 rounded-lg border border-black/10 p-4 dark:border-white/15">
        <div>
          <dt className="text-xs uppercase tracking-wide opacity-60">Score</dt>
          <dd className="mt-1 text-2xl font-semibold">{lead.score ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide opacity-60">
            Confidence
          </dt>
          <dd className="mt-1 text-2xl font-semibold capitalize">
            {lead.confidence ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide opacity-60">Source</dt>
          <dd className="mt-1 text-2xl font-semibold">{lead.source ?? "—"}</dd>
        </div>
      </dl>

      {/* AI reasoning — prominent */}
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-60">
          AI reasoning
        </h2>
        <p className="rounded-lg border border-black/10 bg-black/[.02] p-4 text-sm leading-relaxed dark:border-white/15 dark:bg-white/[.03]">
          {lead.reasoning ?? "Not scored yet."}
        </p>
      </section>

      {/* Full message */}
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-60">
          Message
        </h2>
        <p className="whitespace-pre-wrap rounded-lg border border-black/10 p-4 text-sm leading-relaxed dark:border-white/15">
          {lead.message ?? "—"}
        </p>
      </section>

      {/* Override controls */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-60">
          Manual override
        </h2>
        <OverrideButtons
          leadId={lead.id}
          currentStatus={lead.status}
          overridden={lead.overridden}
          overrideValue={lead.overrideValue}
        />
      </section>

      {/* Raw payload — collapsible */}
      <details className="rounded-lg border border-black/10 dark:border-white/15">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
          Raw payload
        </summary>
        <pre className="overflow-x-auto border-t border-black/10 p-4 font-mono text-xs dark:border-white/15">
          {JSON.stringify(lead.rawPayload, null, 2)}
        </pre>
      </details>
    </div>
  );
}
