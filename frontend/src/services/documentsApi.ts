import { apiClient } from "./api";
import type {
  ClaimDocument,
  DocumentExtractionResponse,
  DocumentListResponse,
} from "../types/document";

export async function listCaseDocumentsApi(
  caseId: string,
  page = 1,
  pageSize = 20
): Promise<DocumentListResponse> {
  const res = await apiClient.get<DocumentListResponse>(
    `/api/v1/cases/${caseId}/documents`,
    { params: { page, page_size: pageSize } }
  );
  return res.data;
}

export async function uploadCaseDocumentApi(
  caseId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<ClaimDocument> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await apiClient.post<ClaimDocument>(
    `/api/v1/cases/${caseId}/documents`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60000,
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    }
  );
  return res.data;
}

export async function getDocumentExtractionApi(
  documentId: string
): Promise<DocumentExtractionResponse> {
  const res = await apiClient.get<DocumentExtractionResponse>(
    `/api/v1/documents/${documentId}/extraction`
  );
  return res.data;
}

export async function retryDocumentProcessingApi(documentId: string): Promise<void> {
  await apiClient.post(`/api/v1/documents/${documentId}/retry`);
}

export async function downloadDocumentApi(
  documentId: string,
  filename: string
): Promise<void> {
  const res = await apiClient.get<Blob>(`/api/v1/documents/${documentId}/download`, {
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(res.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}
