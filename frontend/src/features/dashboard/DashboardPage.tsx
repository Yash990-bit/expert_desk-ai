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
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {extractApiError(error, "Failed to load dashboard data.")}
      </div>
    );
  }

  if (!data) return null;

  const byStatus = data.by_status;
  const statusEntries = Object.entries(byStatus);
  const totalCases = Math.max(data.total_cases, 0);

  const inProgressCount =
    (byStatus.CREATED ?? 0) +
    (byStatus.DOCUMENTS_PENDING ?? 0) +
    (byStatus.PROCESSING ?? 0);
  const readyForReviewCount =
    (byStatus.ANALYSIS_COMPLETED ?? 0) +
    (byStatus.NEEDS_REVIEW ?? 0) +
    (byStatus.ESCALATED ?? 0);
  const completedCount = byStatus.COMPLETED ?? 0;

  const kpiCards = [
    {
      label: "Total Cases",
      value: data.total_cases,
      sub: "Accessible in workspace",
      badgeClass: "bg-[#efe9df] text-[#162e26]",
      icon: "M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z",
    },
    {
      label: "In Progress",
      value: inProgressCount,
      sub: "Pending docs or parsing",
      badgeClass: "bg-[#ece9fc] text-[#4338ca]",
      icon: "M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0z",
    },
    {
      label: "Ready for Review",
      value: readyForReviewCount,
      sub: "Analysis done or flagged",
      badgeClass: "bg-[#d8ed9e]/70 text-[#162e26]",
      icon: "M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
    },
    {
      label: "Completed",
      value: completedCount,
      sub: "Signed off by reviewer",
      badgeClass: "bg-[#e6f5ec] text-[#0f5c54]",
      icon: "M5 13l4 4L19 7",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-white px-3 py-0.5 font-mono text-[11px] font-medium text-[#5e554a]">
            Workspace Overview
          </span>
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#162e26]">
            Claims Dashboard
          </h1>
          <p className="text-sm text-[#5e554a]">
            Monitor active motor insurance claims, verification status, and pending reviews.
          </p>
        </div>

        <Link
          to="/cases/new"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0f5c54] px-5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#0b4842]"
        >
          <span>+ Create new case</span>
        </Link>
      </div>

      {/* 4 Clean White KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#1f1b16]/10 bg-white p-5 shadow-[0_6px_20px_rgba(31,27,22,0.03)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#5e554a]">{card.label}</span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${card.badgeClass}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={card.icon} />
                </svg>
              </span>
            </div>
            <div>
              <p className="text-3xl font-semibold leading-none tracking-tight text-[#162e26] tabular-nums">
                {card.value}
              </p>
              <p className="mt-1.5 text-xs text-[#7b7266]">{card.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Status Distribution */}
      <div className="rounded-2xl border border-[#1f1b16]/10 bg-white p-6 shadow-[0_6px_20px_rgba(31,27,22,0.03)] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#162e26]">Case status distribution</h2>
          <span className="rounded-full bg-[#f7f4ee] px-3 py-0.5 font-mono text-xs font-medium text-[#5e554a] tabular-nums">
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

        {/* Non-truncating wrapping status pills */}
        <div className="flex flex-wrap gap-2.5 pt-1">
          {statusEntries.map(([statusKey, count]) => (
            <div
              key={statusKey}
              className="inline-flex items-center gap-2 rounded-full border border-[#1f1b16]/10 bg-[#fdfbf7] px-3 py-1 text-xs"
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  STATUS_BAR_COLORS[statusKey] ?? "bg-[#7b7266]"
                }`}
              />
              <span className="text-[#5e554a]">{formatStatusLabel(statusKey)}</span>
              <span className="font-mono font-semibold text-[#162e26] tabular-nums">
                {count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Cases Table */}
      <div className="overflow-hidden rounded-2xl border border-[#1f1b16]/10 bg-white shadow-[0_6px_20px_rgba(31,27,22,0.03)]">
        <div className="flex items-center justify-between border-b border-[#1f1b16]/10 px-6 py-4">
          <h2 className="text-sm font-semibold text-[#162e26]">Recent cases</h2>
          <Link
            to="/cases"
            className="text-xs font-medium text-[#0f5c54] hover:underline"
          >
            View all cases &rarr;
          </Link>
        </div>

        {data.recent_cases.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#5e554a]">
              No cases found yet. Create your first motor insurance claim case to get started.
            </p>
            <Link
              to="/cases/new"
              className="inline-flex h-9 items-center rounded-full bg-[#0f5c54] px-4 text-xs font-medium text-white hover:bg-[#0b4842]"
            >
              Create first case
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#1f1b16]/10 text-sm">
              <thead className="bg-[#f7f4ee]/80 text-left text-xs font-medium text-[#5e554a]">
                <tr>
                  <th className="px-6 py-3">Case #</th>
                  <th className="px-6 py-3">Title</th>
                  <th className="px-6 py-3">Claimant</th>
                  <th className="px-6 py-3">Vehicle reg</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Created</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f1b16]/8">
                {data.recent_cases.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-[#f7f4ee]/60">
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
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/cases/${c.id}`}
                        className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-[#fdfbf7] px-3 py-1 text-xs font-medium text-[#162e26] hover:bg-[#efe9df]"
                      >
                        Open &rarr;
                      </Link>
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
