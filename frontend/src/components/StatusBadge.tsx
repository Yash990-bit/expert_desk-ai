import type { CaseStatus } from "../types/case";

const STATUS_CONFIG: Record<CaseStatus, { dot: string; label: string; surface: string }> = {
  CREATED: { dot: "bg-[#7b7266]", label: "Created", surface: "bg-[#fdfbf7] text-[#5e554a]" },
  DOCUMENTS_PENDING: { dot: "bg-amber-600", label: "Documents pending", surface: "bg-amber-50/70 text-amber-900" },
  PROCESSING: { dot: "bg-sky-700", label: "Processing", surface: "bg-sky-50/70 text-sky-900" },
  ANALYSIS_COMPLETED: { dot: "bg-[#0f5c54]", label: "Analysis completed", surface: "bg-teal-50/70 text-[#0f5c54]" },
  NEEDS_REVIEW: { dot: "bg-amber-700", label: "Needs review", surface: "bg-amber-50/80 text-amber-900" },
  ESCALATED: { dot: "bg-red-700", label: "Escalated", surface: "bg-red-50/80 text-red-900" },
  COMPLETED: { dot: "bg-emerald-700", label: "Completed", surface: "bg-emerald-50/80 text-emerald-900" },
};

export function StatusBadge({ status }: { status: CaseStatus }) {
  const cfg = STATUS_CONFIG[status] ?? {
    dot: "bg-[#7b7266]",
    label: status,
    surface: "bg-[#fdfbf7] text-[#5e554a]",
  };
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md border border-[#1f1b16]/10 px-2.5 py-0.5 text-xs font-medium ${cfg.surface}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
