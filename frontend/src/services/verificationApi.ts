import { apiClient } from "./api";
import type {
  VerificationLatestResponse,
  VerificationRun,
} from "../types/verification";

export async function runCaseVerificationApi(
  caseId: string
): Promise<VerificationRun> {
  const res = await apiClient.post<VerificationRun>(
    `/api/v1/cases/${caseId}/verification/run`
  );
  return res.data;
}

export async function getLatestVerificationApi(
  caseId: string
): Promise<VerificationLatestResponse> {
  const res = await apiClient.get<VerificationLatestResponse>(
    `/api/v1/cases/${caseId}/verification`
  );
  return res.data;
}

export async function getVerificationRunApi(
  caseId: string,
  runId: string
): Promise<VerificationRun> {
  const res = await apiClient.get<VerificationRun>(
    `/api/v1/cases/${caseId}/verification/${runId}`
  );
  return res.data;
}
