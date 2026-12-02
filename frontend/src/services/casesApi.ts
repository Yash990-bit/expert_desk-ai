import { apiClient } from "./api";
import type {
  CaseCreateRequest,
  CaseDashboardSummary,
  CaseListResponse,
  CaseStatus,
  CaseUpdateRequest,
  ClaimCase,
} from "../types/case";

export interface ListCasesParams {
  page?: number;
  page_size?: number;
  search?: string;
  status?: CaseStatus | "";
  sort_order?: "asc" | "desc";
}

export async function getDashboardApi(): Promise<CaseDashboardSummary> {
  const res = await apiClient.get<CaseDashboardSummary>("/api/v1/cases/dashboard");
  return res.data;
}

export async function listCasesApi(params: ListCasesParams): Promise<CaseListResponse> {
  const query: Record<string, string | number> = {
    page: params.page ?? 1,
    page_size: params.page_size ?? 10,
    sort_order: params.sort_order ?? "desc",
  };
  if (params.search?.trim()) {
    query.search = params.search.trim();
  }
  if (params.status) {
    query.status = params.status;
  }
  const res = await apiClient.get<CaseListResponse>("/api/v1/cases", { params: query });
  return res.data;
}

export async function getCaseApi(caseId: string): Promise<ClaimCase> {
  const res = await apiClient.get<ClaimCase>(`/api/v1/cases/${caseId}`);
  return res.data;
}

export async function createCaseApi(payload: CaseCreateRequest): Promise<ClaimCase> {
  const res = await apiClient.post<ClaimCase>("/api/v1/cases", payload);
  return res.data;
}

export async function updateCaseApi(
  caseId: string,
  payload: CaseUpdateRequest
): Promise<ClaimCase> {
  const res = await apiClient.patch<ClaimCase>(`/api/v1/cases/${caseId}`, payload);
  return res.data;
}

export async function transitionCaseStatusApi(
  caseId: string,
  target_status: CaseStatus
): Promise<ClaimCase> {
  const res = await apiClient.patch<ClaimCase>(`/api/v1/cases/${caseId}/status`, {
    target_status,
  });
  return res.data;
}

export async function deleteCaseApi(caseId: string): Promise<void> {
  await apiClient.delete(`/api/v1/cases/${caseId}`);
}
