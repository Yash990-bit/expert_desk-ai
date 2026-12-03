export type WorkflowStatus =
  | "PENDING"
  | "RUNNING"
  | "WAITING_FOR_REVIEW"
  | "BLOCKED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type HumanReviewOutcome =
  | "REVIEW_COMPLETED"
  | "ADDITIONAL_INFORMATION_REQUIRED"
  | "ESCALATED";

export interface WorkflowEvent {
  id: string;
  workflow_run_id: string;
  node_name: string;
  event_type: string;
  status: string;
  message: string;
  structured_metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface WorkflowReview {
  id: string;
  workflow_run_id: string;
  reviewer_id: string;
  review_status: HumanReviewOutcome;
  review_notes: string;
  created_at: string;
  updated_at: string;
}

export interface WorkflowReportContent {
  workflow_id: string;
  case_id: string;
  workflow_status: string;
  verification_run_id: string | null;
  document_readiness: string;
  retrieval_status: string;
  verification_summary: Record<string, number>;
  overall_verification_status: string | null;
  requires_human_review: boolean;
  findings: Array<{
    rule_id: string;
    rule_name: string;
    status: string;
    severity: string;
    explanation: string;
  }>;
  missing_information: Array<{ rule_id: string; detail: string }>;
  conflicts: Array<{ rule_id: string; status: string; detail: string }>;
  evidence_references: Array<{
    source_type: string;
    document_id?: string | null;
    chunk_id?: string | null;
    original_filename?: string | null;
    document_type?: string | null;
    page_number?: number | null;
    field_name?: string | null;
    observed_value?: string | null;
    quoted_text?: string | null;
  }>;
  limitations: string[];
  narrative_summary: string;
  report_generation_method: string;
  human_review_outcome?: string;
}

export interface WorkflowReport {
  id: string;
  workflow_run_id: string;
  report_content: WorkflowReportContent;
  report_version: string;
  generation_method: string;
  generated_at: string;
}

export interface WorkflowRun {
  id: string;
  case_id: string;
  initiated_by: string;
  workflow_type: string;
  workflow_version: string;
  status: WorkflowStatus;
  current_node: string | null;
  verification_run_id: string | null;
  document_readiness: string | null;
  retrieval_status: string | null;
  final_outcome: string | null;
  requires_human_review: boolean;
  state_snapshot: Record<string, unknown> | null;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  reviews: WorkflowReview[];
}
