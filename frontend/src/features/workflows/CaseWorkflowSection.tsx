import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../../services/api";
import {
  cancelWorkflowApi,
  listWorkflowsApi,
  startWorkflowApi,
} from "../../services/workflowsApi";
import type { WorkflowStatus } from "../../types/workflow";
import { CaseReviewPanel } from "../reviews/CaseReviewPanel";

interface CaseWorkflowSectionProps {
  caseId: string;
}

const WORKFLOW_STATUS_STYLE: Record<WorkflowStatus, string> = {
  PENDING: "bg-[#efe9df] text-[#5e554a]",
  RUNNING: "bg-[#ece9fc] text-[#4338ca]",
  WAITING_FOR_REVIEW: "bg-[#fef0d7] text-[#92400e]",
  BLOCKED: "bg-[#fef0d7] text-[#92400e]",
  COMPLETED: "bg-[#dcf5e7] text-[#0f5c54]",
  FAILED: "bg-[#f9e4e2] text-[#9b2c25]",
  CANCELLED: "bg-[#efe9df] text-[#7b7266]",
};

const TERMINAL_STATUSES: WorkflowStatus[] = ["COMPLETED", "FAILED", "CANCELLED"];

const NODE_LABELS: Record<string, string> = {
  validate_case_access: "Access Verified",
  load_case_context: "Case Loaded",
  inspect_document_readiness: "Documents Checked",
  run_hybrid_retrieval: "Policy Proof Searched",
  run_deterministic_verification: "8 Rules Checked",
  generate_explanation_and_report: "Report Prepared",
  await_human_review: "Waiting for Reviewer",
  persist_workflow_result: "Results Saved",
};

function formatStatusLabel(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const lower = value.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function CaseWorkflowSection({ caseId }: CaseWorkflowSectionProps) {
  const queryClient = useQueryClient();
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);

  const workflowsQuery = useQuery({
    queryKey: ["workflows", caseId],
    queryFn: () => listWorkflowsApi(caseId),
  });

  const workflows = useMemo(
    () => workflowsQuery.data ?? [],
    [workflowsQuery.data]
  );

  useEffect(() => {
    if (workflows.length === 0) {
      setSelectedWorkflowId(null);
      return;
    }
    const stillExists = workflows.some((w) => w.id === selectedWorkflowId);
    if (!selectedWorkflowId || !stillExists) {
      setSelectedWorkflowId(workflows[0].id);
    }
  }, [workflows, selectedWorkflowId]);

  const activeWorkflow = workflows.find((w) => w.id === selectedWorkflowId) ?? workflows[0] ?? null;

  const invalidateWorkflowQueries = (newWorkflowId?: string) => {
    void queryClient.invalidateQueries({ queryKey: ["workflows", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["case-verification", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["cases", "detail", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["cases"] });
    if (newWorkflowId) {
      setSelectedWorkflowId(newWorkflowId);
    }
  };

  const startMutation = useMutation({
    mutationFn: () => startWorkflowApi(caseId),
    onSuccess: (created) => {
      invalidateWorkflowQueries(created.id);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (workflowId: string) => cancelWorkflowApi(caseId, workflowId),
    onSuccess: (updated) => {
      invalidateWorkflowQueries(updated.id);
    },
  });

  const isTerminal = activeWorkflow ? TERMINAL_STATUSES.includes(activeWorkflow.status) : true;

  return (
    <section className="space-y-6 rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-medium text-[#162e26]">
            Claim Analysis
          </h2>
          <p className="text-xs text-[#7b7266]">
            Checks uploaded PDFs, finds policy proof, runs the 8 rules, and prepares a review report.
          </p>
        </div>

        <button
          type="button"
          onClick={() => startMutation.mutate()}
          disabled={startMutation.isPending}
          className="inline-flex h-10 items-center rounded-full bg-[#0f5c54] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0b4842] disabled:opacity-50"
        >
          {startMutation.isPending ? "Running Analysis..." : "Start Claim Analysis"}
        </button>
      </div>

      {startMutation.isError && (
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-3 text-xs font-medium text-[#9b2c25]">
          {extractApiError(startMutation.error, "Failed to start claim analysis")}
        </div>
      )}

      {cancelMutation.isError && (
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-3 text-xs font-medium text-[#9b2c25]">
          {extractApiError(cancelMutation.error, "Failed to cancel analysis")}
        </div>
      )}

      {workflowsQuery.isLoading && (
        <p className="text-sm text-[#5e554a]">Loading analysis runs...</p>
      )}

      {workflowsQuery.isError && (
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-3 text-xs font-medium text-[#9b2c25]">
          {extractApiError(workflowsQuery.error, "Could not load analysis history")}
        </div>
      )}

      {!workflowsQuery.isLoading && workflows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#1f1b16]/20 bg-[#fdfbf7] p-7 text-center text-sm text-[#5e554a]">
          No analysis runs yet. Click{" "}
          <span className="font-semibold text-[#162e26]">Start Claim Analysis</span> to check your
          uploaded documents and prepare a review report.
        </div>
      )}

      {activeWorkflow && (
        <div className="space-y-5">
          {/* Historical Run Switcher */}
          {workflows.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#7b7266]">
                Runs ({workflows.length}):
              </span>
              {workflows.slice(0, 4).map((w, idx) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedWorkflowId(w.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    w.id === activeWorkflow.id
                      ? "bg-[#162e26] text-white"
                      : "bg-[#f7f4ee] text-[#5e554a] hover:bg-[#efe9df]"
                  }`}
                >
                  {idx === 0 ? "Latest" : `Run ${workflows.length - idx}`} ·{" "}
                  {formatStatusLabel(w.status, "Pending")}
                </button>
              ))}
            </div>
          )}

          {/* 4 Summary Metrics */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#f7f4ee] p-4">
              <p className="text-xs text-[#7b7266]">Analysis Status</p>
              <div className="mt-2">
                <span
                  className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${
                    WORKFLOW_STATUS_STYLE[activeWorkflow.status]
                  }`}
                >
                  {formatStatusLabel(activeWorkflow.status, "Pending")}
                </span>
              </div>
              {activeWorkflow.current_node && (
                <p className="mt-2 text-xs text-[#5e554a]">
                  {NODE_LABELS[activeWorkflow.current_node] ??
                    formatStatusLabel(activeWorkflow.current_node, "")}
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-[#f7f4ee] p-4">
              <p className="text-xs text-[#7b7266]">Documents</p>
              <p className="mt-2 text-sm font-semibold text-[#162e26]">
                {formatStatusLabel(activeWorkflow.document_readiness, "Pending")}
              </p>
              <p className="mt-1 text-xs text-[#5e554a]">
                Started {new Date(activeWorkflow.started_at).toLocaleDateString()}
              </p>
            </div>

            <div className="rounded-2xl bg-[#f7f4ee] p-4">
              <p className="text-xs text-[#7b7266]">Policy Search</p>
              <p className="mt-2 text-sm font-semibold text-[#162e26]">
                {formatStatusLabel(activeWorkflow.retrieval_status, "Pending")}
              </p>
              <p className="mt-1 text-xs text-[#5e554a]">
                Version {activeWorkflow.workflow_version}
              </p>
            </div>

            <div className="rounded-2xl bg-[#f7f4ee] p-4">
              <p className="text-xs text-[#7b7266]">Outcome</p>
              <p className="mt-2 text-sm font-semibold text-[#162e26]">
                {formatStatusLabel(activeWorkflow.final_outcome, "In progress")}
              </p>
              {activeWorkflow.completed_at && (
                <p className="mt-1 text-xs text-[#5e554a]">
                  Finished {new Date(activeWorkflow.completed_at).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>

          {activeWorkflow.error_message && (
            <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-3 text-xs text-[#9b2c25]">
              <span className="font-semibold">Error:</span> {activeWorkflow.error_message}
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#1f1b16]/8 py-3.5">
            <span className="font-mono text-xs text-[#7b7266]">
              Run {activeWorkflow.id.slice(0, 8)}
            </span>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isTerminal && (
                <button
                  type="button"
                  onClick={() => cancelMutation.mutate(activeWorkflow.id)}
                  disabled={cancelMutation.isPending}
                  className="inline-flex h-9 items-center rounded-full border border-[#b94a48]/30 bg-[#fdf2f2] px-4 text-xs font-medium text-[#9b2c25] transition-colors hover:bg-[#f9e4e2] disabled:opacity-50"
                >
                  {cancelMutation.isPending ? "Cancelling..." : "Cancel Run"}
                </button>
              )}

              <Link
                to={`/cases/${caseId}/workflows/${activeWorkflow.id}/report`}
                className="inline-flex h-9 items-center rounded-full bg-[#162e26] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0f5c54]"
              >
                View Full Report →
              </Link>
            </div>
          </div>

          {/* Human Review Panel */}
          <CaseReviewPanel caseId={caseId} workflow={activeWorkflow} />
        </div>
      )}
    </section>
  );
}
