"use client";

import { useState, useTransition } from "react";
import { overrideLead } from "@/src/features/leads/actions/override";

interface OverrideButtonsProps {
  leadId: string;
  currentStatus: "pending" | "qualified" | "rejected" | "review";
  overridden: boolean;
  overrideValue?: string | null;
}

/**
 * Manual override controls on the lead detail page. Calls the org-scoped
 * `overrideLead` server action; the action revalidates the affected pages, so
 * the new status renders without a manual refresh.
 */
export function OverrideButtons({
  leadId,
  currentStatus,
  overridden,
  overrideValue,
}: OverrideButtonsProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleOverride(value: "qualified" | "rejected") {
    setError(null);
    startTransition(async () => {
      try {
        await overrideLead({ leadId, value });
      } catch {
        setError("Could not update. Please try again.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => handleOverride("qualified")}
          disabled={isPending}
          className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
        >
          Qualified
        </button>
        <button
          type="button"
          onClick={() => handleOverride("rejected")}
          disabled={isPending}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
        >
          Rejected
        </button>
        {isPending && (
          <span className="text-sm opacity-70">Saving…</span>
        )}
      </div>

      {overridden && (
        <p className="text-sm opacity-70">
          Manually overridden to{" "}
          <span className="font-medium">{overrideValue ?? currentStatus}</span>.
          The AI score and reasoning below are unchanged.
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
