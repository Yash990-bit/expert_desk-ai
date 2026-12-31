import type { UserRole } from "./auth";

export type ClaimType = "MOTOR_INSURANCE";

export type CaseStatus =
  | "CREATED"
  | "DOCUMENTS_PENDING"
  | "PROCESSING"
  | "ANALYSIS_COMPLETED"
  | "NEEDS_REVIEW"
  | "ESCALATED"
  | "COMPLETED";

export interface CaseUserSummary {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
}

export interface ClaimCase {
  id: string;
  case_number: string;
  title: string;
  description: string | null;
  claim_type: ClaimType;
  vehicle_registration_number: string;
  claimant_name: string;
  accident_date: string;
  status: CaseStatus;
  version: number;
  created_by: string;
  assigned_to: string | null;
  creator: CaseUserSummary | null;
  assignee: CaseUserSummary | null;
  created_at: string;
  updated_at: string;
}

export interface CaseCreateRequest {
  title: string;
  description?: string;
  claim_type: ClaimType;
  vehicle_registration_number: string;
  claimant_name: string;
  accident_date: string;
}

export interface CaseUpdateRequest {
  title?: string;
  description?: string | null;
  vehicle_registration_number?: string;
  claimant_name?: string;
  accident_date?: string;
  assigned_to?: string | null;
  version?: number;
}

export interface CaseListResponse {
  items: ClaimCase[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface CaseDashboardSummary {
  total_cases: number;
  by_status: Record<string, number>;
  recent_cases: ClaimCase[];
}
