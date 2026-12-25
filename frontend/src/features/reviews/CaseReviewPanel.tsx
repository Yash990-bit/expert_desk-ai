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
    description: "I have checked the verification results and supporting evidence.",
  },
  {
    value: "ADDITIONAL_INFORMATION_REQUIRED",
    label: "Needs More Info",
    description: "Missing or unclear documents must be uploaded before continuing.",
  },
  {
    value: "ESCALATED",
    label: "Escalate",
    description: "Send this claim to a senior reviewer for closer inspection.",
  },
];

const OUTCOME_BADGE: Record<HumanReviewOutcome, string> = {
  REVIEW_COMPLETED: "bg-[#dcf5e7] text-[#0f5c54]",
  ADDITIONAL_INFORMATION_REQUIRED: "bg-[#fef0d7] text-[#92400e]",
  ESCALATED: "bg-[#f9e4e2] text-[#9b2c25]",
};

function formatOutcomeLabel(outcome: HumanReviewOutcome): string {
  return (
    REVIEW_OUTCOME_OPTIONS.find((o) => o.value === outcome)?.label ??
    outcome.replace(/_/g, " ")
  );
}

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
      setFeedback("Review recorded. You can now resume and finalize the report.");
      invalidateAll();
    },
  });

  const resumeMutation = useMutation({
    mutationFn: () => resumeWorkflowApi(caseId, workflow.id),
    onSuccess: () => {
      setFeedback("Analysis resumed and finalized.");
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
      ? extractApiError(resumeMutation.error, "Failed to resume analysis")
      : null;

  return (
    <div className="space-y-4 rounded-2xl border border-[#1f1b16]/10 bg-[#f7f4ee]/70 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="font-display text-xl font-medium text-[#162e26]">
            Human Review Decision
          </h3>
          <p className="text-xs text-[#5e554a]">
            AI never approves or rejects claims. Authorized reviewers record their decision here.
          </p>
        </div>
        {workflow.requires_human_review && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fef0d7] px-3 py-1 text-xs font-semibold text-[#92400e]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#d97706]" aria-hidden="true" />
            Review Required
          </span>
        )}
      </div>

      {actionError && (
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-2.5 text-xs font-medium text-[#9b2c25]">
          {actionError}
        </div>
      )}

      {feedback && (
        <div className="rounded-2xl border border-[#0f5c54]/20 bg-[#e6f5ec] px-4 py-2.5 text-xs font-medium text-[#0f5c54]">
          {feedback}
        </div>
      )}

      {/* Existing Review History */}
      {hasExistingReviews ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#5e554a]">
            Recorded Reviews ({workflow.reviews.length})
          </p>
          <div className="space-y-2">
            {workflow.reviews.map((rev) => (
              <div
                key={rev.id}
                className="space-y-1.5 rounded-2xl border border-[#1f1b16]/10 bg-white p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-0.5 font-semibold ${
                      OUTCOME_BADGE[rev.review_status] ?? "bg-[#efe9df] text-[#162e26]"
                    }`}
                  >
                    {formatOutcomeLabel(rev.review_status)}
                  </span>
                  <span className="text-[#7b7266]">
                    {new Date(rev.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-[#162e26]">{rev.review_notes}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#7b7266]">No human reviews recorded for this run yet.</p>
      )}

      {/* Reviewer Action Form */}
      {isWaitingForReview && (
        <div className="border-t border-[#1f1b16]/10 pt-4">
          {canReview ? (
            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold text-[#162e26]">
                  Review Outcome
                </p>
                <div className="flex flex-wrap gap-2">
                  {REVIEW_OUTCOME_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setReviewStatus(opt.value)}
                      className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                        reviewStatus === opt.value
                          ? "bg-[#0f5c54] text-white"
                          : "border border-[#1f1b16]/12 bg-white text-[#5e554a] hover:bg-[#efe9df]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[#5e554a]">
                  {REVIEW_OUTCOME_OPTIONS.find((o) => o.value === reviewStatus)?.description}
                </p>
              </div>

              <div>
                <label
                  htmlFor={`review-notes-${workflow.id}`}
                  className="mb-1.5 block text-xs font-semibold text-[#162e26]"
                >
                  Reviewer Notes *
                </label>
                <textarea
                  id={`review-notes-${workflow.id}`}
                  rows={3}
                  required
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Write your findings, verified proof, or reason for escalation..."
                  className="w-full rounded-xl border border-[#1f1b16]/12 bg-white px-3.5 py-2.5 text-sm text-[#162e26] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={reviewMutation.isPending || !reviewNotes.trim()}
                  className="inline-flex h-10 items-center rounded-full bg-[#0f5c54] px-5 text-xs font-medium text-white transition-colors hover:bg-[#0b4842] disabled:opacity-50"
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
                    className="inline-flex h-10 items-center rounded-full bg-[#162e26] px-5 text-xs font-medium text-white transition-colors hover:bg-[#0f5c54] disabled:opacity-50"
                  >
                    {resumeMutation.isPending
                      ? "Finalizing..."
                      : "Resume & Complete"}
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="rounded-2xl border border-[#1f1b16]/10 bg-white px-4 py-3 text-xs text-[#5e554a]">
              Paused for human review. Only{" "}
              <span className="font-semibold text-[#162e26]">Senior Reviewers</span> or{" "}
              <span className="font-semibold text-[#162e26]">Admins</span> can record a decision
              here.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
