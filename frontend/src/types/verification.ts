export type VerificationRuleStatus =
  | "PASS"
  | "FAIL"
  | "NEEDS_REVIEW"
  | "INSUFFICIENT_EVIDENCE"
  | "NOT_APPLICABLE";

export type VerificationRunStatus = "RUNNING" | "COMPLETED" | "FAILED";
export type RuleSeverity = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface VerificationEvidence {
  id: string;
  document_id: string | null;
  chunk_id: string | null;
  original_filename: string | null;
  document_type: string | null;
  source_element_id: string | null;
  page_number: number | null;
  field_name: string | null;
  observed_value: string | null;
  quoted_text: string | null;
  source_type: string;
}

export interface VerificationResult {
  id: string;
  rule_id: string;
  rule_name: string;
  rule_version: string;
  category: string;
  status: VerificationRuleStatus;
  severity: RuleSeverity;
  explanation: string;
  expected_condition: string;
  observed_values: Record<string, unknown> | null;
  evaluated_at: string;
  evidence_items: VerificationEvidence[];
}

export interface VerificationSummary {
  total_rules: number;
  passed: number;
  failed: number;
  needs_review: number;
  insufficient_evidence: number;
  not_applicable: number;
  overall_status: VerificationRuleStatus;
}

export interface VerificationRun {
  id: string;
  case_id: string;
  initiated_by: string;
  run_number: number;
  status: VerificationRunStatus;
  overall_status: VerificationRuleStatus | null;
  ruleset_version: string;
  started_at: string;
  completed_at: string | null;
  summary: VerificationSummary | null;
  error_message: string | null;
  created_at: string;
  results: VerificationResult[];
}

export interface VerificationRunHistoryItem {
  id: string;
  run_number: number;
  status: VerificationRunStatus;
  overall_status: VerificationRuleStatus | null;
  ruleset_version: string;
  started_at: string;
  completed_at: string | null;
  summary: VerificationSummary | null;
}

export interface VerificationLatestResponse {
  case_id: string;
  latest_run: VerificationRun | null;
  history: VerificationRunHistoryItem[];
}
