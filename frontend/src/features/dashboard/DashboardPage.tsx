import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { StatusBadge } from "../../components/StatusBadge";
import { extractApiError } from "../../services/api";
import { getDashboardApi } from "../../services/casesApi";

export function DashboardPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["cases", "dashboard"],
    queryFn: getDashboardApi,
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading dashboard metrics...</p>;
  }

  if (isError) {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {extractApiError(error, "Failed to load dashboard data.")}
      </div>
    );
  }

  if (!data) return null;

  const statusEntries = Object.entries(data.by_status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Claims Dashboard</h1>
          <p className="text-sm text-slate-600">
            Overview of insurance claim cases you are authorized to access.
          </p>
        </div>
        <Link
          to="/cases/new"
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Create New Case
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Accessible Cases</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{data.total_cases}</p>
        </div>
        {statusEntries.slice(0, 3).map(([statusKey, count]) => (
          <div
            key={statusKey}
            className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
          >
            <p className="text-xs font-medium text-slate-500">
              {statusKey.replace(/_/g, " ")}
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{count}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-slate-900">Status Breakdown</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {statusEntries.map(([statusKey, count]) => (
            <div
              key={statusKey}
              className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2"
            >
              <p className="truncate text-[11px] font-medium text-slate-500">
                {statusKey.replace(/_/g, " ")}
              </p>
              <p className="mt-0.5 text-lg font-semibold text-slate-900">{count}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Recent Cases</h2>
          <Link to="/cases" className="text-xs font-medium text-slate-700 hover:underline">
            View all cases
          </Link>
        </div>

        {data.recent_cases.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No cases found. Create your first motor insurance claim case to get started.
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
                {data.recent_cases.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs text-slate-700">
                      <Link to={`/cases/${c.id}`} className="font-medium hover:underline">
                        {c.case_number}
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-900">{c.title}</td>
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
      </div>
    </div>
  );
}
