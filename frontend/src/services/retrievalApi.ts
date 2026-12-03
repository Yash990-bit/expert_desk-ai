import { apiClient } from "./api";
import type {
  DocumentIndexStatusResponse,
  SearchRequest,
  SearchResponse,
} from "../types/retrieval";

export async function indexDocumentApi(
  documentId: string
): Promise<DocumentIndexStatusResponse> {
  const res = await apiClient.post<DocumentIndexStatusResponse>(
    `/api/v1/documents/${documentId}/index`
  );
  return res.data;
}

export async function searchCaseApi(
  caseId: string,
  payload: SearchRequest
): Promise<SearchResponse> {
  const res = await apiClient.post<SearchResponse>(
    `/api/v1/cases/${caseId}/search`,
    payload
  );
  return res.data;
}
