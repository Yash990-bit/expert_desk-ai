import type { CaseStatus } from "../types/case";

const STATUS_STYLES: Record<CaseStatus, string> = {
  CREATED: "bg-slate-100 text-slate-700 border-slate-200",
  DOCUMENTS_PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  PROCESSING: "bg-blue-50 text-blue-800 border-blue-200",
  ANALYSIS_COMPLETED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  NEEDS_REVIEW: "bg-orange-50 text-orange-800 border-orange-200",
  ESCALATED: "bg-red-50 text-red-800 border-red-200",
  COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export function StatusBadge({ status }: { status: CaseStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}
