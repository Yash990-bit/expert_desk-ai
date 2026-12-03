import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../../services/api";
import {
  cancelWorkflowApi,
  getWorkflowEventsApi,
  listWorkflowsApi,
  startWorkflowApi,
} from "../../services/workflowsApi";
import type { WorkflowStatus } from "../../types/workflow";
import { CaseReviewPanel } from "../reviews/CaseReviewPanel";

interface CaseWorkflowSectionProps {
  caseId: string;
}

const WORKFLOW_STATUS_STYLE: Record<WorkflowStatus, string> = {
  PENDING: "bg-slate-100 text-slate-700 border-slate-200",
  RUNNING: "bg-blue-100 text-blue-800 border-blue-200",
  WAITING_FOR_REVIEW: "bg-amber-100 text-amber-800 border-amber-200",
  BLOCKED: "bg-orange-100 text-orange-800 border-orange-200",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  FAILED: "bg-rose-100 text-rose-800 border-rose-200",
  CANCELLED: "bg-slate-200 text-slate-600 border-slate-300",
};

const TERMINAL_STATUSES: WorkflowStatus[] = ["COMPLETED", "FAILED", "CANCELLED"];

export function CaseWorkflowSection({ caseId }: CaseWorkflowSectionProps) {
  const queryClient = useQueryClient();
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);

  const workflowsQuery = useQuery({
    queryKey: ["workflows", caseId],
    queryFn: () => listWorkflowsApi(caseId),
  });

  const workflows = workflowsQuery.data ?? [];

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

  const eventsQuery = useQuery({
    queryKey: ["workflow-events", caseId, activeWorkflow?.id],
    queryFn: () => getWorkflowEventsApi(caseId, activeWorkflow!.id),
    enabled: Boolean(activeWorkflow?.id),
  });

  const invalidateWorkflowQueries = (newWorkflowId?: string) => {
    void queryClient.invalidateQueries({ queryKey: ["workflows", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["case-verification", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["cases", "detail", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["cases"] });
    if (newWorkflowId) {
      setSelectedWorkflowId(newWorkflowId);
      void queryClient.invalidateQueries({ queryKey: ["workflow-events", caseId, newWorkflowId] });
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
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            LangGraph Agentic Claim Workflow
          </h2>
          <p className="text-sm text-slate-600">
            Orchestrates document readiness, hybrid retrieval, deterministic verification, human
            review checkpoints, and explainable report generation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => startMutation.mutate()}
          disabled={startMutation.isPending}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
        >
          {startMutation.isPending ? "Running Claim Analysis..." : "Start Claim Analysis"}
        </button>
      </div>

      {startMutation.isError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {extractApiError(startMutation.error, "Failed to start claim analysis workflow")}
        </div>
      )}

      {cancelMutation.isError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {extractApiError(cancelMutation.error, "Failed to cancel workflow")}
        </div>
      )}

      {workflowsQuery.isLoading && (
        <div className="text-sm text-slate-500">Loading workflow executions...</div>
      )}

      {workflowsQuery.isError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {extractApiError(workflowsQuery.error, "Could not load workflow history")}
        </div>
      )}

      {!workflowsQuery.isLoading && workflows.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
          No workflow runs yet. Click <span className="font-semibold">Start Claim Analysis</span> to
          execute the end-to-end LangGraph orchestration pipeline.
        </div>
      )}

      {activeWorkflow && (
        <div className="space-y-5">
          {/* Historical Workflow Run Selector */}
          {workflows.length > 1 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <label
                htmlFor="workflow-run-select"
                className="text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Execution History ({workflows.length}):
              </label>
              <select
                id="workflow-run-select"
                value={activeWorkflow.id}
                onChange={(e) => setSelectedWorkflowId(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                {workflows.map((w, idx) => (
                  <option key={w.id} value={w.id}>
                    {idx === 0 ? "[Latest] " : ""}
                    {new Date(w.started_at).toLocaleString()} — {w.status}
                    {w.final_outcome ? ` (${w.final_outcome})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Selected Workflow Summary Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-xs font-medium text-slate-500">Workflow Status</div>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    WORKFLOW_STATUS_STYLE[activeWorkflow.status]
                  }`}
                >
                  {activeWorkflow.status}
                </span>
              </div>
              {activeWorkflow.current_node && (
                <div className="mt-1 text-xs text-slate-500">
                  Node: <code className="text-slate-700">{activeWorkflow.current_node}</code>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-xs font-medium text-slate-500">Document Readiness</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">
                {activeWorkflow.document_readiness ?? "Pending"}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Started {new Date(activeWorkflow.started_at).toLocaleString()}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-xs font-medium text-slate-500">Retrieval Status</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">
                {activeWorkflow.retrieval_status ?? "Pending"}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Version {activeWorkflow.workflow_version}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-xs font-medium text-slate-500">Final / Current Outcome</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">
                {activeWorkflow.final_outcome ?? "Awaiting Completion"}
              </div>
              {activeWorkflow.completed_at && (
                <div className="mt-1 text-xs text-slate-500">
                  Completed {new Date(activeWorkflow.completed_at).toLocaleString()}
                </div>
              )}
            </div>
          </div>

          {activeWorkflow.error_message && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <span className="font-semibold">Workflow Error:</span> {activeWorkflow.error_message}
            </div>
          )}

          {/* Action Bar: Report Link + Cancel */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 py-3">
            <div className="text-xs text-slate-500">
              Run ID: <code className="text-slate-700">{activeWorkflow.id}</code>
              {activeWorkflow.verification_run_id && (
                <>
                  {" "}
                  • Verification Run:{" "}
                  <code className="text-slate-700">{activeWorkflow.verification_run_id}</code>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isTerminal && (
                <button
                  type="button"
                  onClick={() => cancelMutation.mutate(activeWorkflow.id)}
                  disabled={cancelMutation.isPending}
                  className="rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  {cancelMutation.isPending ? "Cancelling..." : "Cancel Workflow"}
                </button>
              )}

              <Link
                to={`/cases/${caseId}/workflows/${activeWorkflow.id}/report`}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                View Structured Report
              </Link>
            </div>
          </div>

          {/* Human Review Panel */}
          <CaseReviewPanel caseId={caseId} workflow={activeWorkflow} />

          {/* Chronological Execution Timeline */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Workflow Execution Timeline</h3>
            {eventsQuery.isLoading && (
              <p className="text-xs text-slate-500">Loading execution events...</p>
            )}
            {eventsQuery.isError && (
              <p className="text-xs text-rose-600">
                {extractApiError(eventsQuery.error, "Failed to load workflow events")}
              </p>
            )}
            {eventsQuery.data && eventsQuery.data.length > 0 && (
              <ol className="relative border-l border-slate-200 ml-2 space-y-3 pl-4">
                {eventsQuery.data.map((ev) => (
                  <li key={ev.id} className="text-xs">
                    <span className="absolute -left-1.5 mt-1 h-2.5 w-2.5 rounded-full border border-white bg-indigo-500" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-800">
                        <code>{ev.node_name}</code>{" "}
                        <span className="font-normal text-slate-500">({ev.event_type})</span>
                      </div>
                      <span className="text-slate-400">
                        {new Date(ev.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600">{ev.message}</p>
                  </li>
                ))}
              </ol>
            )}
            {eventsQuery.data && eventsQuery.data.length === 0 && (
              <p className="text-xs text-slate-500">No events recorded for this run.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
