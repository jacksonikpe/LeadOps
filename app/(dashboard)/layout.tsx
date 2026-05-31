import { auth } from "@clerk/nextjs/server";
import { OrganizationSwitcher } from "@clerk/nextjs";
import Link from "next/link";

/**
 * Dashboard shell. `proxy.ts` already requires a signed-in user for these
 * routes; here we additionally require an ACTIVE ORG, because every dashboard
 * query is org-scoped (rule 1) and there is nothing to show without one.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { orgId } = await auth();

  if (!orgId) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
        <h1 className="text-lg font-semibold">
          Create or select an organization
        </h1>
        <p className="text-sm opacity-70">
          Leads are scoped to an organization. Choose one to continue.
        </p>
        <OrganizationSwitcher />
      </div>
    );
  }

  return (
    <div className="flex flex-1">
      <aside className="w-48 shrink-0 border-r border-black/10 px-4 py-6 dark:border-white/15">
        <nav className="flex flex-col gap-1">
          <Link
            href="/leads"
            className="rounded-md px-3 py-2 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10"
          >
            Leads
          </Link>
        </nav>
      </aside>
      <main className="flex-1 px-6 py-6">{children}</main>
    </div>
  );
}
