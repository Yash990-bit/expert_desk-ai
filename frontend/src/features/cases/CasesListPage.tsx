import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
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

export function CasesListPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CaseStatus | "">("");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["cases", "list", { page, search, status }],
    queryFn: () => listCasesApi({ page, page_size: 10, search, status }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1f1b16]">
            Insurance Cases
          </h1>
          <p className="text-sm text-[#5e554a]">
            Search, filter, and manage motor insurance claim cases
          </p>
        </div>
        <Link
          to="/cases/new"
          className="inline-flex h-10 items-center rounded-lg bg-[#0f5c54] px-4 text-sm font-medium text-white hover:bg-[#0b4842]"
        >
          New case
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-4">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search case #, title, claimant, or vehicle reg"
          className="h-9 min-w-[240px] flex-1 rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as CaseStatus | "");
            setPage(1);
          }}
          className="h-9 rounded-lg border border-[#1f1b16]/15 bg-white px-3 text-sm text-[#1f1b16] focus:border-[#0f5c54] focus:outline-none"
        >
          <option value="">All statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </div>

      {isLoading && <p className="text-sm text-slate-600">Loading cases...</p>}

      {isError && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {extractApiError(error, "Failed to load cases.")}
        </div>
      )}

      {data && (
        <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
          {data.items.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No matching cases found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5">Case #</th>
                    <th className="px-5 py-2.5">Title</th>
                    <th className="px-5 py-2.5">Claimant</th>
                    <th className="px-5 py-2.5">Vehicle Reg</th>
                    <th className="px-5 py-2.5">Status</th>
                    <th className="px-5 py-2.5">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-mono text-xs text-slate-700">
                        <Link to={`/cases/${c.id}`} className="font-medium hover:underline">
                          {c.case_number}
                        </Link>
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-900">
                        <Link to={`/cases/${c.id}`} className="hover:underline">
                          {c.title}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-slate-700">{c.claimant_name}</td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-700">
                        {c.vehicle_registration_number}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        {new Date(c.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <span>
              Page {data.page} of {data.total_pages} ({data.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-300 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= data.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-300 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
