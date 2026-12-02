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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Insurance Cases</h1>
          <p className="text-sm text-slate-600">
            Search, filter, and manage motor insurance claim cases.
          </p>
        </div>
        <Link
          to="/cases/new"
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          New Case
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search case #, title, claimant, or vehicle reg..."
          className="min-w-[240px] flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as CaseStatus | "");
            setPage(1);
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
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
