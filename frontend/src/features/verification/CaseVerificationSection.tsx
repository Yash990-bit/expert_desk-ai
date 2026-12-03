import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../../services/api";
import {
  getLatestVerificationApi,
  getVerificationRunApi,
  runCaseVerificationApi,
} from "../../services/verificationApi";
import type { VerificationRuleStatus } from "../../types/verification";

const RULE_STATUS_STYLE: Record<VerificationRuleStatus, string> = {
  PASS: "bg-emerald-50 text-emerald-800 border-emerald-200",
  FAIL: "bg-red-50 text-red-800 border-red-200",
  NEEDS_REVIEW: "bg-amber-50 text-amber-800 border-amber-200",
  INSUFFICIENT_EVIDENCE: "bg-slate-100 text-slate-700 border-slate-300",
  NOT_APPLICABLE: "bg-slate-50 text-slate-500 border-slate-200",
};

export function CaseVerificationSection({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const latestQuery = useQuery({
    queryKey: ["case-verification", caseId],
    queryFn: () => getLatestVerificationApi(caseId),
  });

  const historicalQuery = useQuery({
    queryKey: ["case-verification-run", caseId, selectedRunId],
    queryFn: () => getVerificationRunApi(caseId, selectedRunId!),
    enabled: Boolean(selectedRunId),
  });

  const runMutation = useMutation({
    mutationFn: () => runCaseVerificationApi(caseId),
    onSuccess: async (createdRun) => {
      setRunError(null);
      setSelectedRunId(createdRun.id);
      await queryClient.invalidateQueries({ queryKey: ["case-verification", caseId] });
      await queryClient.invalidateQueries({
        queryKey: ["case-verification-run", caseId, createdRun.id],
      });
    },
    onError: (err) => {
      setRunError(extractApiError(err, "Failed to run verification."));
    },
  });

  const activeRun = selectedRunId
    ? historicalQuery.data ?? latestQuery.data?.latest_run
    : latestQuery.data?.latest_run;

  const history = latestQuery.data?.history ?? [];

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Deterministic Verification &amp; Rules Engine
          </h2>
          <p className="text-xs text-slate-500">
            Decision-support checks only — results assist human review and never approve or reject claims.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {history.length > 0 && (
            <select
              aria-label="Select verification run"
              value={selectedRunId ?? activeRun?.id ?? ""}
              onChange={(e) => setSelectedRunId(e.target.value || null)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              {history.map((h) => (
                <option key={h.id} value={h.id}>
                  Run #{h.run_number} — {h.overall_status ?? h.status} (
                  {new Date(h.started_at).toLocaleString()})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={runMutation.isPending}
            onClick={() => runMutation.mutate()}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {runMutation.isPending ? "Running Verification..." : "Run Verification"}
          </button>
        </div>
      </div>

      {runError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {runError}
        </div>
      )}

      {latestQuery.isLoading && (
        <p className="text-sm text-slate-600">Loading verification history...</p>
      )}

      {!latestQuery.isLoading && !activeRun && (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
          No verification runs recorded for this case yet. Click &ldquo;Run Verification&rdquo; to evaluate uploaded documents.
        </div>
      )}

      {activeRun && (
        <div className="space-y-5">
          {activeRun.summary && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Overall</p>
                <p className="mt-1 text-xs font-semibold text-slate-900">
                  {activeRun.summary.overall_status.replace(/_/g, " ")}
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Total Rules</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {activeRun.summary.total_rules}
                </p>
              </div>
              <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3">
                <p className="text-[11px] font-medium text-emerald-700">Passed</p>
                <p className="mt-1 text-lg font-semibold text-emerald-900">
                  {activeRun.summary.passed}
                </p>
              </div>
              <div className="rounded-md border border-red-200 bg-red-50/60 p-3">
                <p className="text-[11px] font-medium text-red-700">Failed</p>
                <p className="mt-1 text-lg font-semibold text-red-900">
                  {activeRun.summary.failed}
                </p>
              </div>
              <div className="rounded-md border border-amber-200 bg-amber-50/60 p-3">
                <p className="text-[11px] font-medium text-amber-800">Needs Review</p>
                <p className="mt-1 text-lg font-semibold text-amber-900">
                  {activeRun.summary.needs_review}
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Insufficient</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {activeRun.summary.insufficient_evidence}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {activeRun.results.map((res) => (
              <div
                key={res.id}
                className="rounded-md border border-slate-200 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {res.rule_name}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {res.category} · Severity: {res.severity} · v{res.rule_version}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium ${
                      RULE_STATUS_STYLE[res.status]
                    }`}
                  >
                    {res.status.replace(/_/g, " ")}
                  </span>
                </div>

                <p className="text-sm text-slate-800">{res.explanation}</p>
                <p className="text-xs text-slate-500">
                  <span className="font-medium text-slate-700">Expected:</span>{" "}
                  {res.expected_condition}
                </p>

                {res.evidence_items.length > 0 && (
                  <div className="mt-2 rounded bg-slate-50 p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Supporting Evidence ({res.evidence_items.length})
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {res.evidence_items.map((ev) => (
                        <li key={ev.id} className="leading-relaxed">
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                            {ev.source_type}
                          </span>{" "}
                          {ev.original_filename && (
                            <span className="font-medium text-slate-900">
                              {ev.original_filename}
                            </span>
                          )}
                          {ev.page_number !== null && ` (Page ${ev.page_number})`}
                          {ev.field_name && ` [${ev.field_name}]`}
                          {ev.observed_value && `: "${ev.observed_value}"`}
                          {ev.quoted_text && (
                            <span className="text-slate-500"> — {ev.quoted_text}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
