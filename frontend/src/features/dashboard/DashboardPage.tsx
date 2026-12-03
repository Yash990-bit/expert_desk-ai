import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { StatusBadge } from "../../components/StatusBadge";
import { extractApiError } from "../../services/api";
import { getDashboardApi } from "../../services/casesApi";

const STATUS_BAR_COLORS: Record<string, string> = {
  CREATED: "bg-[#7b7266]",
  DOCUMENTS_PENDING: "bg-amber-500",
  PROCESSING: "bg-sky-700",
  ANALYSIS_COMPLETED: "bg-[#0f5c54]",
  NEEDS_REVIEW: "bg-amber-700",
  ESCALATED: "bg-red-700",
  COMPLETED: "bg-emerald-700",
};

function formatStatusLabel(key: string): string {
  const lower = key.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function DashboardPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["cases", "dashboard"],
    queryFn: getDashboardApi,
  });

  if (isLoading) {
    return <p className="text-sm text-[#5e554a]">Loading dashboard metrics...</p>;
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {extractApiError(error, "Failed to load dashboard data.")}
      </div>
    );
  }

  if (!data) return null;

  const statusEntries = Object.entries(data.by_status);
  const totalCases = Math.max(data.total_cases, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1f1b16]">
            Claims Dashboard
          </h1>
          <p className="text-sm text-[#5e554a]">
            Authorized motor insurance cases and current verification workload
          </p>
        </div>
        <Link
          to="/cases/new"
          className="inline-flex h-10 items-center rounded-lg bg-[#0f5c54] px-4 text-sm font-medium text-white hover:bg-[#0b4842]"
        >
          Create new case
        </Link>
      </div>

      {/* Key Figures Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5">
          <p className="text-xs font-medium text-[#7b7266]">Total Accessible Cases</p>
          <p className="mt-2.5 text-[30px] font-medium leading-none text-[#1f1b16] tabular-nums">
            {data.total_cases}
          </p>
        </div>
        {statusEntries.slice(0, 3).map(([statusKey, count]) => (
          <div
            key={statusKey}
            className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5"
          >
            <p className="text-xs font-medium text-[#7b7266]">
              {formatStatusLabel(statusKey)}
            </p>
            <p className="mt-2.5 text-[30px] font-medium leading-none text-[#1f1b16] tabular-nums">
              {count}
            </p>
          </div>
        ))}
      </div>

      {/* Status Distribution Moment */}
      <div className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-[#1f1b16]">Case status distribution</h2>
          <span className="font-mono text-xs text-[#7b7266] tabular-nums">
            {totalCases} total
          </span>
        </div>

        <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#efe9df]">
          {totalCases > 0 &&
            statusEntries.map(([statusKey, count]) => {
              if (!count) return null;
              const pct = (count / totalCases) * 100;
              return (
                <div
                  key={statusKey}
                  style={{ width: `${pct}%` }}
                  className={STATUS_BAR_COLORS[statusKey] ?? "bg-[#7b7266]"}
                  title={`${formatStatusLabel(statusKey)}: ${count}`}
                />
              );
            })}
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 pt-1 sm:grid-cols-4 lg:grid-cols-7">
          {statusEntries.map(([statusKey, count]) => (
            <div key={statusKey} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 truncate text-[#5e554a]">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    STATUS_BAR_COLORS[statusKey] ?? "bg-[#7b7266]"
                  }`}
                />
                <span className="truncate">{formatStatusLabel(statusKey)}</span>
              </span>
              <span className="ml-2 font-mono font-medium text-[#1f1b16] tabular-nums">
                {count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Cases Ledger */}
      <div className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1f1b16]/10 px-6 py-4">
          <h2 className="text-sm font-medium text-[#1f1b16]">Recent cases</h2>
          <Link to="/cases" className="text-xs font-medium text-[#0f5c54] hover:underline">
            View all cases
          </Link>
        </div>

        {data.recent_cases.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5e554a]">
            No cases found. Create your first motor insurance claim case to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#1f1b16]/10 text-sm">
              <thead className="bg-[#efe9df]/50 text-left text-xs font-medium text-[#5e554a]">
                <tr>
                  <th className="px-6 py-3">Case #</th>
                  <th className="px-6 py-3">Title</th>
                  <th className="px-6 py-3">Claimant</th>
                  <th className="px-6 py-3">Vehicle reg</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f1b16]/8">
                {data.recent_cases.map((c) => (
                  <tr key={c.id} className="hover:bg-[#efe9df]/40">
                    <td className="px-6 py-3.5 font-mono text-xs text-[#0f5c54] tabular-nums">
                      <Link to={`/cases/${c.id}`} className="font-medium hover:underline">
                        {c.case_number}
                      </Link>
                    </td>
                    <td className="px-6 py-3.5 font-medium text-[#1f1b16]">
                      <Link to={`/cases/${c.id}`} className="hover:underline">
                        {c.title}
                      </Link>
                    </td>
                    <td className="px-6 py-3.5 text-[#5e554a]">{c.claimant_name}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-[#5e554a]">
                      {c.vehicle_registration_number}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono text-xs text-[#7b7266] tabular-nums">
                      {new Date(c.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
