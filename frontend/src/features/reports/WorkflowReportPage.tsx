import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BrandLogo } from "../../components/BrandLogo";
import { extractApiError } from "../../services/api";
import { getWorkflowReportApi } from "../../services/workflowsApi";

const FINDING_BADGE: Record<string, string> = {
  PASS: "bg-[#dcf5e7] text-[#0f5c54]",
  FAIL: "bg-[#f9e4e2] text-[#9b2c25]",
  NEEDS_REVIEW: "bg-[#fef0d7] text-[#92400e]",
  INSUFFICIENT_EVIDENCE: "bg-[#efe9df] text-[#5e554a]",
  NOT_APPLICABLE: "bg-[#f7f4ee] text-[#7b7266]",
};

function formatLabel(value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  switch (value) {
    case "PASS":
      return "Passed";
    case "FAIL":
      return "Mismatch";
    case "NEEDS_REVIEW":
      return "Needs Review";
    case "INSUFFICIENT_EVIDENCE":
      return "Missing Proof";
    case "NOT_APPLICABLE":
      return "Not Applicable";
    default: {
      const lower = value.replace(/_/g, " ").toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    }
  }
}

export function WorkflowReportPage() {
  const { caseId, workflowId } = useParams<{ caseId: string; workflowId: string }>();

  const reportQuery = useQuery({
    queryKey: ["workflow-report", caseId, workflowId],
    queryFn: () => getWorkflowReportApi(caseId!, workflowId!),
    enabled: Boolean(caseId && workflowId),
  });

  const handleExportJson = () => {
    if (!reportQuery.data) return;
    const blob = new Blob([JSON.stringify(reportQuery.data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `claim-report-${workflowId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (reportQuery.isLoading) {
    return (
      <div className="py-10 text-sm text-[#5e554a]">
        Loading claim report...
      </div>
    );
  }

  if (reportQuery.isError) {
    return (
      <div className="space-y-4">
        <Link
          to={`/cases/${caseId}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#1f1b16]/15 bg-white px-4 text-sm font-medium text-[#162e26] hover:bg-[#efe9df]/60"
        >
          ← Back to Case
        </Link>
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] p-4 text-sm text-[#9b2c25]">
          {extractApiError(
            reportQuery.error,
            "Structured report is not available yet for this analysis run."
          )}
        </div>
      </div>
    );
  }

  const report = reportQuery.data!;
  const content = report.report_content;
  const summaryEntries = Object.entries(content.verification_summary ?? {});

  return (
    <div className="animate-page-fade mx-auto max-w-4xl space-y-6 print:max-w-none">
      {/* Top Toolbar (hidden in print) */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link
          to={`/cases/${caseId}?tab=analysis`}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#1f1b16]/15 bg-white px-4 text-sm font-medium text-[#162e26] transition-colors hover:bg-[#efe9df]/60"
        >
          ← Back to Case
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex h-10 items-center rounded-full border border-[#1f1b16]/15 bg-white px-4 text-xs font-medium text-[#162e26] transition-colors hover:bg-[#efe9df]/60"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0f5c54] px-5 text-xs font-medium text-white transition-colors hover:bg-[#0b4842]"
          >
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Unified Single-Document Report Sheet */}
      <article className="relative overflow-hidden divide-y divide-[#1f1b16]/10 rounded-3xl border border-[#1f1b16]/12 bg-white px-6 py-8 sm:px-10 sm:py-10 shadow-[0_12px_36px_rgba(31,27,22,0.06)] print:rounded-none print:border-0 print:px-0 print:py-0 print:shadow-none">
        {/* Centered Large ExpertDesk AI Logo Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.07] print:opacity-[0.06]"
        >
          <img
            src="/logo.svg"
            alt=""
            className="h-[320px] w-[320px] object-contain sm:h-[400px] sm:w-[400px]"
          />
        </div>

        {/* Letterhead Header */}
        <header className="space-y-6 pb-7 print:space-y-3 print:pb-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-3">
              <BrandLogo size="md" subtitle="Evidence-Grounded Claim Report" />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#162e26]">
                  Claim Review &amp; Verification Report
                </h1>
                <p className="mt-1 font-mono text-xs text-[#7b7266] tabular-nums">
                  Generated {new Date(report.generated_at).toLocaleString()} · Version{" "}
                  {report.report_version}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-start sm:items-end gap-1.5 text-xs">
              <span className="rounded-full bg-[#efe9df] px-3 py-1 font-semibold text-[#162e26]">
                Analysis: {formatLabel(content.workflow_status)}
              </span>
              {content.overall_verification_status && (
                <span className="rounded-full bg-[#e6f5ec] px-3 py-1 font-semibold text-[#0f5c54]">
                  Checks: {formatLabel(content.overall_verification_status)}
                </span>
              )}
              {content.human_review_outcome && (
                <span className="rounded-full bg-[#162e26] px-3 py-1 font-semibold text-[#d8ed9e]">
                  Reviewer: {formatLabel(content.human_review_outcome)}
                </span>
              )}
            </div>
          </div>

          {/* Key Metrics Strip */}
          <div className="grid grid-cols-2 gap-4 border-t border-[#1f1b16]/8 pt-5 sm:grid-cols-4">
            <div>
              <p className="text-[11px] font-medium text-[#7b7266]">Documents</p>
              <p className="mt-1 text-sm font-semibold text-[#162e26]">
                {formatLabel(content.document_readiness)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#7b7266]">Policy Search</p>
              <p className="mt-1 text-sm font-semibold text-[#162e26]">
                {formatLabel(content.retrieval_status)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#7b7266]">Human Review</p>
              <p className="mt-1 text-sm font-semibold text-[#162e26]">
                {content.requires_human_review ? "Required" : "Not Required"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#7b7266]">Rule Summary</p>
              <p className="mt-1 text-xs font-semibold text-[#162e26]">
                {summaryEntries.length > 0
                  ? summaryEntries
                      .filter(([, v]) => Number(v) > 0)
                      .map(([k, v]) => `${formatLabel(k)}: ${v}`)
                      .join(" · ") || "No checks run yet"
                  : "N/A"}
              </p>
            </div>
          </div>
        </header>

        {/* Summary */}
        <section className="space-y-2 py-7 print:break-inside-avoid print:py-3.5">
          <h2 className="font-display text-xl font-medium text-[#162e26]">
            Summary
          </h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1f1b16]">
            {content.narrative_summary}
          </p>
        </section>

        {/* Rule Findings */}
        <section className="space-y-4 py-7 print:space-y-2 print:py-3.5">
          <h2 className="font-display text-xl font-medium text-[#162e26]">
            Rule Findings ({content.findings.length})
          </h2>
          {content.findings.length === 0 ? (
            <p className="text-sm text-[#7b7266]">No rule findings recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#1f1b16]/8 border-t border-[#1f1b16]/8">
              {content.findings.map((f) => (
                <div
                  key={f.rule_id}
                  className="space-y-1 py-3.5 print:break-inside-avoid"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#162e26]">
                      {f.rule_name}
                    </span>
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                        FINDING_BADGE[f.status] ?? "bg-[#efe9df] text-[#162e26]"
                      }`}
                    >
                      {formatLabel(f.status)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#5e554a]">
                    {f.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Missing Info & Conflicts */}
        <section className="grid grid-cols-1 gap-8 py-7 md:grid-cols-2 print:break-inside-avoid print:gap-5 print:py-3.5">
          <div className="space-y-2.5">
            <h2 className="font-display text-xl font-medium text-[#162e26]">
              Missing Information ({content.missing_information.length})
            </h2>
            {content.missing_information.length === 0 ? (
              <p className="text-sm text-[#7b7266]">No missing information reported.</p>
            ) : (
              <ul className="space-y-2 text-xs text-[#92400e]">
                {content.missing_information.map((m, idx) => (
                  <li
                    key={`${m.rule_id}-${idx}`}
                    className="border-l-2 border-[#d97706] pl-3 py-0.5"
                  >
                    <span className="font-semibold">{formatLabel(m.rule_id)}:</span>{" "}
                    {m.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-xl font-medium text-[#162e26]">
              Conflicts ({content.conflicts.length})
            </h2>
            {content.conflicts.length === 0 ? (
              <p className="text-sm text-[#7b7266]">No conflicts detected.</p>
            ) : (
              <ul className="space-y-2 text-xs text-[#9b2c25]">
                {content.conflicts.map((c, idx) => (
                  <li
                    key={`${c.rule_id}-${idx}`}
                    className="border-l-2 border-[#b94a48] pl-3 py-0.5"
                  >
                    <span className="font-semibold">
                      {formatLabel(c.rule_id)} ({formatLabel(c.status)}):
                    </span>{" "}
                    {c.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Supporting Evidence */}
        <section className="space-y-3 py-7 print:space-y-2 print:py-3.5">
          <h2 className="font-display text-xl font-medium text-[#162e26]">
            Supporting Evidence ({content.evidence_references.length})
          </h2>
          {content.evidence_references.length === 0 ? (
            <p className="text-sm text-[#7b7266]">No evidence citations attached.</p>
          ) : (
            <div className="divide-y divide-[#1f1b16]/8 border-t border-[#1f1b16]/8">
              {content.evidence_references.map((ev, idx) => (
                <div
                  key={idx}
                  className="space-y-1.5 py-3.5 text-xs print:break-inside-avoid"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#162e26]">
                    <span>
                      {ev.original_filename ?? "Document"}{" "}
                      {ev.document_type ? `(${formatLabel(ev.document_type)})` : ""}
                    </span>
                    {ev.page_number != null && (
                      <span className="font-mono text-[11px] text-[#5e554a]">
                        Page {ev.page_number}
                      </span>
                    )}
                  </div>
                  {ev.field_name && (
                    <p className="text-[#5e554a]">
                      <span className="font-medium text-[#162e26]">
                        {formatLabel(ev.field_name)}
                      </span>
                      {ev.observed_value ? `: ${ev.observed_value}` : ""}
                    </p>
                  )}
                  {ev.quoted_text && (
                    <blockquote className="border-l-2 border-[#0f5c54]/40 pl-3 italic text-[#5e554a]">
                      &ldquo;{ev.quoted_text}&rdquo;
                    </blockquote>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Important Notes */}
        {content.limitations.length > 0 && (
          <section className="space-y-2 py-7 print:break-inside-avoid print:py-3.5">
            <h2 className="font-display text-xl font-medium text-[#162e26]">
              Important Notes
            </h2>
            <ul className="list-disc space-y-1 pl-5 text-xs text-[#5e554a]">
              {content.limitations.map((lim, idx) => (
                <li key={idx}>{lim}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Official Document Footer (shown only in print so screen never shows 2 footers) */}
        <footer className="hidden flex-wrap items-center justify-between gap-2 pt-4 text-[11px] text-[#7b7266] print:flex">
          <span>ExpertDesk AI · Evidence-Grounded Motor Claims Report</span>
          <span>Decision-support only · Human review remains final authority</span>
        </footer>
      </article>
    </div>
  );
}
