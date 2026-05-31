import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { listLeads } from "@/src/features/leads/queries/listLeads";
import { StatusPill, NeedsReviewBadge } from "@/src/components/ui/StatusPill";

const dateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default async function LeadsPage() {
  // orgId is resolved from the session (rule 1); the layout guarantees it's set.
  const { orgId } = await auth();
  if (!orgId) return null;

  const leads = await listLeads(orgId);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Leads</h1>

      {leads.length === 0 ? (
        <p className="text-sm opacity-70">
          No leads yet. They’ll appear here once your form starts sending them.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/15">
          <table className="w-full text-sm">
            <thead className="border-b border-black/10 text-left text-xs uppercase tracking-wide opacity-60 dark:border-white/15">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Confidence</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr
                  key={lead.id}
                  className="border-b border-black/5 last:border-0 hover:bg-black/[.03] dark:border-white/10 dark:hover:bg-white/[.04]"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {lead.name ?? "—"}
                    </Link>
                  </td>
                  <td className="px-4 py-3 opacity-80">{lead.email ?? "—"}</td>
                  <td className="px-4 py-3">{lead.score ?? "—"}</td>
                  <td className="px-4 py-3 capitalize opacity-80">
                    {lead.confidence ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <StatusPill status={lead.status} />
                      {lead.confidence === "low" && <NeedsReviewBadge />}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap opacity-70">
                    {dateFmt.format(lead.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
