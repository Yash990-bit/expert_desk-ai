import { FormEvent, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../../services/api";
import { resumeWorkflowApi, submitWorkflowReviewApi } from "../../services/workflowsApi";
import type { HumanReviewOutcome, WorkflowRun } from "../../types/workflow";
import { useAuth } from "../auth/AuthContext";

interface CaseReviewPanelProps {
  caseId: string;
  workflow: WorkflowRun;
}

const REVIEW_OUTCOME_OPTIONS: Array<{
  value: HumanReviewOutcome;
  label: string;
  description: string;
}> = [
  {
    value: "REVIEW_COMPLETED",
    label: "Review Completed",
    description: "Reviewer has inspected the deterministic verification results and evidence.",
  },
  {
    value: "ADDITIONAL_INFORMATION_REQUIRED",
    label: "Additional Information Required",
    description: "Missing or unclear documentation must be provided before further action.",
  },
  {
    value: "ESCALATED",
    label: "Escalated",
    description: "Escalate claim to senior adjuster / fraud / special investigations unit.",
  },
];

const OUTCOME_BADGE: Record<HumanReviewOutcome, string> = {
  REVIEW_COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  ADDITIONAL_INFORMATION_REQUIRED: "bg-amber-100 text-amber-800 border-amber-200",
  ESCALATED: "bg-rose-100 text-rose-800 border-rose-200",
};

export function CaseReviewPanel({ caseId, workflow }: CaseReviewPanelProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canReview = user?.role === "ADMIN" || user?.role === "SENIOR_REVIEWER";

  const [reviewStatus, setReviewStatus] = useState<HumanReviewOutcome>("REVIEW_COMPLETED");
  const [reviewNotes, setReviewNotes] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const isWaitingForReview =
    workflow.status === "WAITING_FOR_REVIEW" || workflow.status === "BLOCKED";
  const hasExistingReviews = workflow.reviews.length > 0;

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["workflows", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["case-verification", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["workflow-events", caseId, workflow.id] });
    void queryClient.invalidateQueries({ queryKey: ["workflow-report", caseId, workflow.id] });
    void queryClient.invalidateQueries({ queryKey: ["cases", "detail", caseId] });
    void queryClient.invalidateQueries({ queryKey: ["cases"] });
  };

  const reviewMutation = useMutation({
    mutationFn: () =>
      submitWorkflowReviewApi(caseId, workflow.id, {
        review_status: reviewStatus,
        review_notes: reviewNotes.trim(),
      }),
    onSuccess: () => {
      setReviewNotes("");
      setFeedback("Human review recorded. You can now resume the workflow to finalize the report.");
      invalidateAll();
    },
  });

  const resumeMutation = useMutation({
    mutationFn: () => resumeWorkflowApi(caseId, workflow.id),
    onSuccess: () => {
      setFeedback("Workflow resumed and finalized.");
      invalidateAll();
    },
  });

  const handleSubmitReview = (e: FormEvent) => {
    e.preventDefault();
    if (!reviewNotes.trim()) return;
    setFeedback(null);
    reviewMutation.mutate();
  };

  const actionError = reviewMutation.isError
    ? extractApiError(reviewMutation.error, "Failed to submit human review")
    : resumeMutation.isError
      ? extractApiError(resumeMutation.error, "Failed to resume workflow")
      : null;

  return (
    <div className="rounded-lg border border-neutral-200/80 bg-[#fafafa] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm font-medium text-[#171717]">Human Review &amp; Audit Checkpoint</h3>
          <p className="text-xs text-neutral-500">
            AI/LangGraph never approves or rejects claims. Authorized reviewers record human
            decisions here before resuming the workflow.
          </p>
        </div>
        {workflow.requires_human_review && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-600" aria-hidden="true" />
            Human Review Required
          </span>
        )}
      </div>

      {actionError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {actionError}
        </div>
      )}

      {feedback && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {feedback}
        </div>
      )}

      {/* Existing Review History */}
      {hasExistingReviews ? (
        <div className="space-y-2">
          <div className="text-xs font-medium text-neutral-500 tabular-nums">
            Recorded Reviews ({workflow.reviews.length})
          </div>
          <div className="space-y-2">
            {workflow.reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-md border border-slate-200 bg-white p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 font-medium ${
                      OUTCOME_BADGE[rev.review_status] ?? "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {rev.review_status}
                  </span>
                  <span className="text-slate-500">
                    {new Date(rev.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-slate-800 whitespace-pre-wrap">{rev.review_notes}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500 italic">No human reviews recorded for this run yet.</p>
      )}

      {/* Reviewer Action Form */}
      {isWaitingForReview && (
        <div className="border-t border-slate-200 pt-3">
          {canReview ? (
            <div className="space-y-4">
              <form onSubmit={handleSubmitReview} className="space-y-3">
                <div>
                  <label
                    htmlFor={`review-outcome-${workflow.id}`}
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Review Outcome
                  </label>
                  <select
                    id={`review-outcome-${workflow.id}`}
                    value={reviewStatus}
                    onChange={(e) => setReviewStatus(e.target.value as HumanReviewOutcome)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  >
                    {REVIEW_OUTCOME_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    {REVIEW_OUTCOME_OPTIONS.find((o) => o.value === reviewStatus)?.description}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor={`review-notes-${workflow.id}`}
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Reviewer Notes (required for audit trail)
                  </label>
                  <textarea
                    id={`review-notes-${workflow.id}`}
                    rows={3}
                    required
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Document your findings, evidence verified, or reason for escalation..."
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={reviewMutation.isPending || !reviewNotes.trim()}
                    className="rounded-lg bg-[#0f5c54] px-4 py-2 text-xs font-medium text-white hover:bg-[#0b4842] disabled:opacity-50"
                  >
                    {reviewMutation.isPending ? "Recording Review..." : "Submit Human Review"}
                  </button>

                  {hasExistingReviews && (
                    <button
                      type="button"
                      disabled={resumeMutation.isPending}
                      onClick={() => {
                        setFeedback(null);
                        resumeMutation.mutate();
                      }}
                      className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {resumeMutation.isPending
                        ? "Resuming Workflow..."
                        : "Resume & Complete Workflow"}
                    </button>
                  )}
                </div>
              </form>
            </div>
          ) : (
            <div className="rounded-md border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-600">
              This workflow is paused at a human review checkpoint. Only{" "}
              <span className="font-semibold text-slate-800">Senior Reviewers</span> or{" "}
              <span className="font-semibold text-slate-800">Admins</span> can submit a human review
              and resume execution.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
