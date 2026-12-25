import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { NewCasePillButton } from "../../components/NewCaseButton";
import { StatusBadge } from "../../components/StatusBadge";
import { extractApiError } from "../../services/api";
import { listCasesApi } from "../../services/casesApi";
import type { CaseStatus } from "../../types/case";

const ALL_STATUSES: CaseStatus[] = [
  "CREATED",
  "DOCUMENTS_PENDING",
  "PROCESSING",
  "ANALYSIS_COMPLETED",
  "NEEDS_REVIEW",
  "ESCALATED",
  "COMPLETED",
];

function formatStatusLabel(key: string): string {
  const lower = key.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function formatCardDate(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function CasesListPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CaseStatus | "">("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["cases", "list", { page, search, status, sortOrder }],
    queryFn: () =>
      listCasesApi({ page, page_size: 9, search, status, sort_order: sortOrder }),
  });

  return (
    <div className="space-y-7">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center rounded-full border border-[#1f1b16]/12 bg-white px-3 py-0.5 font-mono text-[11px] font-medium text-[#5e554a]">
            All Claims
          </span>
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#162e26]">
            Insurance Cases
          </h1>
        </div>

        <NewCasePillButton />
      </div>

      {/* Search & Status Filter Pills */}
      <div className="space-y-4 rounded-3xl border border-[#1f1b16]/10 bg-white p-5 shadow-[0_6px_20px_rgba(31,27,22,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1">
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b7266]"
            >
              <circle cx="9" cy="9" r="6" />
              <path d="M13.5 13.5L17 17" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search case #, title, claimant, or vehicle reg"
              className="h-10 w-full rounded-full border border-[#1f1b16]/12 bg-[#f7f4ee]/60 pl-10 pr-4 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"));
              setPage(1);
            }}
            className="inline-flex h-10 items-center rounded-full border border-[#1f1b16]/12 bg-[#f7f4ee] px-4 text-xs font-medium text-[#162e26] transition-colors hover:bg-[#efe9df]"
          >
            {sortOrder === "desc" ? "Newest first" : "Oldest first"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStatus("");
              setPage(1);
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              status === ""
                ? "bg-[#0f5c54] text-white"
                : "bg-[#f7f4ee] text-[#5e554a] hover:bg-[#efe9df] hover:text-[#162e26]"
            }`}
          >
            All statuses
          </button>
          {ALL_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                status === s
                  ? "bg-[#0f5c54] text-white"
                  : "bg-[#f7f4ee] text-[#5e554a] hover:bg-[#efe9df] hover:text-[#162e26]"
              }`}
            >
              {formatStatusLabel(s)}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="text-sm text-[#5e554a]">Loading cases...</p>}

      {isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {extractApiError(error, "Failed to load cases.")}
        </div>
      )}

      {data && (
        <div className="space-y-5">
          {data.items.length === 0 ? (
            <div className="rounded-3xl border border-[#1f1b16]/10 bg-white p-10 text-center shadow-[0_6px_20px_rgba(31,27,22,0.03)]">
              <p className="font-display text-2xl text-[#162e26]">
                No matching cases found
              </p>
              <p className="mt-1.5 text-sm text-[#5e554a]">
                Try clearing your search or selecting a different status filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {data.items.map((c) => (
                <Link
                  key={c.id}
                  to={`/cases/${c.id}`}
                  className="flex flex-col justify-between rounded-2xl border border-[#1f1b16]/10 bg-white p-5 shadow-[0_6px_20px_rgba(31,27,22,0.03)] transition-colors hover:border-[#0f5c54]/35"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#0f5c54]">
                        {c.case_number}
                      </span>
                      <StatusBadge status={c.status} />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-medium text-[#162e26] line-clamp-1">
                        {c.title}
                      </h2>
                      <p className="mt-1 text-xs text-[#5e554a]">
                        {c.claimant_name} ·{" "}
                        <span className="font-mono">
                          {c.vehicle_registration_number}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#1f1b16]/8 pt-3 text-xs text-[#7b7266]">
                    <span>{formatCardDate(c.created_at)}</span>
                    <span className="font-medium text-[#162e26]">Open →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Centered Pill Pagination */}
          <div className="flex flex-col items-center gap-2.5 pt-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#1f1b16]/12 bg-white px-4 text-sm font-medium text-[#162e26] shadow-[0_2px_8px_rgba(31,27,22,0.03)] transition-colors hover:bg-[#efe9df]/60 disabled:opacity-40"
              >
                <span aria-hidden="true">←</span>
                <span>Previous</span>
              </button>

              {Array.from({ length: data.total_pages }, (_, idx) => idx + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === data.total_pages ||
                    Math.abs(p - page) <= 1
                )
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  const showEllipsis = prev !== undefined && p - prev > 1;
                  const isCurrent = p === data.page;
                  return (
                    <span key={p} className="inline-flex items-center gap-2">
                      {showEllipsis && (
                        <span className="px-1 text-sm text-[#7b7266]">…</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setPage(p)}
                        aria-current={isCurrent ? "page" : undefined}
                        className={`inline-flex h-9 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                          isCurrent
                            ? "w-9 bg-[#0f5c54] text-white shadow-[0_4px_12px_rgba(15,92,84,0.22)]"
                            : "min-w-[44px] border border-[#1f1b16]/12 bg-white px-3.5 text-[#162e26] shadow-[0_2px_8px_rgba(31,27,22,0.03)] hover:bg-[#efe9df]/60"
                        }`}
                      >
                        {p}
                      </button>
                    </span>
                  );
                })}

              <button
                type="button"
                disabled={page >= data.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#1f1b16]/12 bg-white px-4 text-sm font-medium text-[#162e26] shadow-[0_2px_8px_rgba(31,27,22,0.03)] transition-colors hover:bg-[#efe9df]/60 disabled:opacity-40"
              >
                <span>Next</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>

            <span className="text-xs text-[#7b7266]">
              Page {data.page} of {data.total_pages} ({data.total} total)
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
