import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { extractApiError } from "../../services/api";
import { getWorkflowReportApi } from "../../services/workflowsApi";

const FINDING_BADGE: Record<string, string> = {
  PASS: "bg-emerald-100 text-emerald-800 border-emerald-200",
  FAIL: "bg-rose-100 text-rose-800 border-rose-200",
  NEEDS_REVIEW: "bg-amber-100 text-amber-800 border-amber-200",
  NOT_APPLICABLE: "bg-slate-100 text-slate-600 border-slate-200",
};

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
      <div className="mx-auto max-w-5xl py-10 text-sm text-slate-500">
        Loading structured claim report...
      </div>
    );
  }

  if (reportQuery.isError) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Link
          to={`/cases/${caseId}`}
          className="inline-flex text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          &larr; Back to Case
        </Link>
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {extractApiError(
            reportQuery.error,
            "Structured report is not available yet for this workflow run."
          )}
        </div>
      </div>
    );
  }

  const report = reportQuery.data!;
  const content = report.report_content;
  const summaryEntries = Object.entries(content.verification_summary ?? {});

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link
          to={`/cases/${caseId}`}
          className="inline-flex text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          &larr; Back to Case
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Print Report
          </button>
        </div>
      </div>

      {/* Report Header */}
      <header className="rounded-xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#0f5c54]">
              ExpertDesk AI • Evidence-Grounded Claim Report
            </div>
            <h1 className="font-display mt-1 text-2xl font-medium tracking-[-0.015em] text-[#1f1b16]">
              Structured Verification &amp; Workflow Report
            </h1>
            <p className="mt-1 font-mono text-xs text-[#7b7266] tabular-nums">
              Generated {new Date(report.generated_at).toLocaleString()} • Version{" "}
              {report.report_version} • Method:{" "}
              <code className="text-[#1f1b16]">{report.generation_method}</code>
            </p>
          </div>

          <div className="flex flex-col items-end gap-1 text-xs">
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-800">
              Workflow: {content.workflow_status}
            </span>
            {content.overall_verification_status && (
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-800">
                Verification: {content.overall_verification_status}
              </span>
            )}
            {content.human_review_outcome && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                Human Review: {content.human_review_outcome}
              </span>
            )}
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-slate-100 pt-4">
          <div>
            <div className="text-xs text-slate-500">Document Readiness</div>
            <div className="text-sm font-semibold text-slate-900">{content.document_readiness}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Retrieval Status</div>
            <div className="text-sm font-semibold text-slate-900">{content.retrieval_status}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Human Review Required</div>
            <div className="text-sm font-semibold text-slate-900">
              {content.requires_human_review ? "Yes" : "No"}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Verification Counts</div>
            <div className="text-xs font-medium text-slate-800 mt-0.5">
              {summaryEntries.length > 0
                ? summaryEntries.map(([k, v]) => `${k}: ${v}`).join(" • ")
                : "N/A"}
            </div>
          </div>
        </div>
      </header>

      {/* Narrative Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-2">
        <h2 className="text-base font-semibold text-slate-900">Executive Narrative Summary</h2>
        <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
          {content.narrative_summary}
        </p>
      </section>

      {/* Deterministic Rule Findings */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Deterministic Rule Findings ({content.findings.length})
        </h2>
        {content.findings.length === 0 ? (
          <p className="text-sm text-slate-500">No rule findings recorded.</p>
        ) : (
          <div className="space-y-2">
            {content.findings.map((f) => (
              <div
                key={f.rule_id}
                className="rounded-lg border border-slate-200 p-3 text-sm space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-slate-900">
                    {f.rule_name}{" "}
                    <span className="text-xs font-normal text-slate-500">({f.rule_id})</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">Severity: {f.severity}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-semibold ${
                        FINDING_BADGE[f.status] ?? "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {f.status}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-600">{f.explanation}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Missing Info & Conflicts */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Missing Information ({content.missing_information.length})
          </h2>
          {content.missing_information.length === 0 ? (
            <p className="text-sm text-slate-500">No missing information gaps reported.</p>
          ) : (
            <ul className="space-y-2 text-xs text-slate-700">
              {content.missing_information.map((m, idx) => (
                <li key={`${m.rule_id}-${idx}`} className="rounded-md bg-amber-50 p-2.5 border border-amber-200">
                  <span className="font-semibold text-amber-900">{m.rule_id}:</span> {m.detail}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Evidence Conflicts ({content.conflicts.length})
          </h2>
          {content.conflicts.length === 0 ? (
            <p className="text-sm text-slate-500">No evidence conflicts detected.</p>
          ) : (
            <ul className="space-y-2 text-xs text-slate-700">
              {content.conflicts.map((c, idx) => (
                <li key={`${c.rule_id}-${idx}`} className="rounded-md bg-rose-50 p-2.5 border border-rose-200">
                  <span className="font-semibold text-rose-900">
                    {c.rule_id} ({c.status}):
                  </span>{" "}
                  {c.detail}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Evidence References */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Evidence Citations ({content.evidence_references.length})
        </h2>
        {content.evidence_references.length === 0 ? (
          <p className="text-sm text-slate-500">No evidence citations attached.</p>
        ) : (
          <div className="space-y-2">
            {content.evidence_references.map((ev, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-800">
                  <span>
                    {ev.original_filename ?? "Document"}{" "}
                    {ev.document_type ? `(${ev.document_type})` : ""}
                  </span>
                  <span className="text-slate-500">
                    {ev.page_number != null ? `Page ${ev.page_number} • ` : ""}
                    Source: {ev.source_type}
                  </span>
                </div>
                {ev.field_name && (
                  <div className="text-slate-700">
                    Field: <code className="text-slate-900">{ev.field_name}</code>
                    {ev.observed_value ? ` = ${ev.observed_value}` : ""}
                  </div>
                )}
                {ev.quoted_text && (
                  <blockquote className="border-l-2 border-indigo-300 pl-2 text-slate-600 italic">
                    &ldquo;{ev.quoted_text}&rdquo;
                  </blockquote>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Limitations */}
      {content.limitations.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-2">
          <h2 className="text-base font-semibold text-slate-900">Limitations & Caveats</h2>
          <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
            {content.limitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
