import { apiClient } from "./api";
import type {
  HumanReviewOutcome,
  WorkflowEvent,
  WorkflowReport,
  WorkflowReview,
  WorkflowRun,
} from "../types/workflow";

export async function startWorkflowApi(caseId: string): Promise<WorkflowRun> {
  const res = await apiClient.post<WorkflowRun>(`/api/v1/cases/${caseId}/workflow/run`);
  return res.data;
}

export async function listWorkflowsApi(caseId: string): Promise<WorkflowRun[]> {
  const res = await apiClient.get<WorkflowRun[]>(`/api/v1/cases/${caseId}/workflow`);
  return res.data;
}

export async function getWorkflowApi(
  caseId: string,
  workflowId: string
): Promise<WorkflowRun> {
  const res = await apiClient.get<WorkflowRun>(
    `/api/v1/cases/${caseId}/workflow/${workflowId}`
  );
  return res.data;
}

export async function getWorkflowEventsApi(
  caseId: string,
  workflowId: string
): Promise<WorkflowEvent[]> {
  const res = await apiClient.get<WorkflowEvent[]>(
    `/api/v1/cases/${caseId}/workflow/${workflowId}/events`
  );
  return res.data;
}

export async function getWorkflowReportApi(
  caseId: string,
  workflowId: string
): Promise<WorkflowReport> {
  const res = await apiClient.get<WorkflowReport>(
    `/api/v1/cases/${caseId}/workflow/${workflowId}/report`
  );
  return res.data;
}

export async function submitWorkflowReviewApi(
  caseId: string,
  workflowId: string,
  payload: { review_status: HumanReviewOutcome; review_notes: string }
): Promise<WorkflowReview> {
  const res = await apiClient.post<WorkflowReview>(
    `/api/v1/cases/${caseId}/workflow/${workflowId}/review`,
    payload
  );
  return res.data;
}

export async function resumeWorkflowApi(
  caseId: string,
  workflowId: string
): Promise<WorkflowRun> {
  const res = await apiClient.post<WorkflowRun>(
    `/api/v1/cases/${caseId}/workflow/${workflowId}/resume`
  );
  return res.data;
}

export async function cancelWorkflowApi(
  caseId: string,
  workflowId: string
): Promise<WorkflowRun> {
  const res = await apiClient.post<WorkflowRun>(
    `/api/v1/cases/${caseId}/workflow/${workflowId}/cancel`
  );
  return res.data;
}
