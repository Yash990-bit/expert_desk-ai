import { useRef, useState, type DragEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useCarDrive } from "../../components/NewCaseButton";
import { extractApiError } from "../../services/api";
import {
  downloadDocumentApi,
  listCaseDocumentsApi,
  retryDocumentProcessingApi,
  uploadCaseDocumentApi,
} from "../../services/documentsApi";
import { indexDocumentApi } from "../../services/retrievalApi";
import type { DocumentProcessingStatus } from "../../types/document";

const MAX_SIZE_BYTES = 20 * 1024 * 1024;

const PROCESSING_BADGE: Record<DocumentProcessingStatus, string> = {
  UPLOADED: "bg-slate-100 text-slate-700 border-slate-200",
  VALIDATING: "bg-slate-100 text-slate-700 border-slate-200",
  QUEUED: "bg-amber-50 text-amber-800 border-amber-200",
  PROCESSING: "bg-blue-50 text-blue-800 border-blue-200",
  CLASSIFIED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  EXTRACTED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  FAILED: "bg-red-50 text-red-800 border-red-200",
};

const ACTIVE_STATUSES = new Set<DocumentProcessingStatus>([
  "UPLOADED",
  "VALIDATING",
  "QUEUED",
  "PROCESSING",
  "CLASSIFIED",
  "EXTRACTED",
]);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CaseDocumentsSection({
  caseId,
  canModify,
}: {
  caseId: string;
  canModify: boolean;
}) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const { phase, onMouseEnter, onMouseLeave, onTransitionEnd } = useCarDrive();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["case-documents", caseId],
    queryFn: () => listCaseDocumentsApi(caseId),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      return items.some((d) => ACTIVE_STATUSES.has(d.processing_status)) ? 2500 : false;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) =>
      uploadCaseDocumentApi(caseId, file, (pct) => setUploadProgress(pct)),
    onSuccess: async (doc) => {
      setUploadError(null);
      setUploadProgress(null);
      setUploadSuccess(`Uploaded "${doc.original_filename}" for processing.`);
      await queryClient.invalidateQueries({ queryKey: ["case-documents", caseId] });
    },
    onError: (err) => {
      setUploadProgress(null);
      setUploadSuccess(null);
      setUploadError(extractApiError(err, "Document upload failed."));
    },
  });

  const retryMutation = useMutation({
    mutationFn: (documentId: string) => retryDocumentProcessingApi(documentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["case-documents", caseId] });
    },
  });

  const indexMutation = useMutation({
    mutationFn: (documentId: string) => indexDocumentApi(documentId),
    onSuccess: async () => {
      setUploadError(null);
      setUploadSuccess("Document indexed for evidence search.");
      await queryClient.invalidateQueries({ queryKey: ["case-documents", caseId] });
    },
    onError: (err) => {
      setUploadError(extractApiError(err, "Indexing failed."));
    },
  });

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploadSuccess(null);

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setUploadError("Only PDF (.pdf) documents are supported.");
      return;
    }
    if (file.size === 0) {
      setUploadError("Selected file is empty.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setUploadError("File exceeds the 20 MB upload limit.");
      return;
    }

    uploadMutation.mutate(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!canModify) return;
    handleFile(e.dataTransfer.files?.[0]);
  };

  const carTransformClass =
    phase === "active"
      ? "translate-x-0 opacity-100 transition-all duration-300 ease-out"
      : phase === "exiting"
        ? "translate-x-[520px] opacity-0 transition-all duration-350 ease-in"
        : "-translate-x-12 opacity-0 transition-none";

  return (
    <section className="space-y-5 rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-medium text-[#162e26]">
            Case Documents
          </h2>
          <p className="mt-1 text-xs text-[#7b7266]">
            Upload your claim PDFs — policy, claim form, repair bill, or police report.
          </p>
        </div>
      </div>

      {canModify && (
        <div
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative overflow-hidden rounded-2xl border-2 border-dashed p-7 text-center transition-colors ${
            isDragging
              ? "border-[#0f5c54] bg-[#e6f5ec]/40"
              : "border-[#1f1b16]/20 bg-[#fdfbf7] hover:border-[#0f5c54]/50 hover:bg-white"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <p className="text-sm font-medium text-[#162e26]">
            Drag and drop a PDF here, or{" "}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="font-semibold text-[#0f5c54] underline hover:text-[#0b4842] disabled:opacity-50"
            >
              browse files
            </button>
          </p>
          <p className="mt-1 text-xs text-[#7b7266]">PDF only, up to 20 MB</p>

          <div
            aria-hidden="true"
            className="pointer-events-none mx-auto mt-4 flex max-w-md items-center"
          >
            <svg
              viewBox="0 0 36 16"
              fill="none"
              onTransitionEnd={onTransitionEnd}
              className={`h-4 w-8 shrink-0 motion-reduce:transition-none ${carTransformClass}`}
            >
              <path
                d="M4 11H3C2.2 11 1.5 10.3 1.5 9.5V7.8C1.5 7 2.1 6.3 2.9 6.1L7 5.3L11.2 2C11.9 1.4 12.8 1.1 13.7 1.1H21.5C22.7 1.1 23.8 1.6 24.6 2.5L27.5 5.4L31.8 6.2C32.9 6.4 33.7 7.4 33.7 8.5V9.5C33.7 10.3 33 11 32.2 11H30.8"
                stroke="#0f5c54"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M11.8 11H23.2"
                stroke="#0f5c54"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle cx="8" cy="11.5" r="2.6" fill="#0f5c54" />
              <circle cx="27" cy="11.5" r="2.6" fill="#0f5c54" />
            </svg>
            <div
              className={`ml-2 h-px flex-1 border-b border-dashed border-[#0f5c54]/35 transition-opacity duration-300 ${
                phase === "active" ? "opacity-100" : "opacity-0"
              }`}
            />
          </div>

          {uploadProgress !== null && (
            <div className="mx-auto mt-3 max-w-xs">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#efe9df]">
                <div
                  className="h-full bg-[#0f5c54] transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-[#5e554a]">
                Uploading... {uploadProgress}%
              </p>
            </div>
          )}
        </div>
      )}

      {uploadError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {uploadError}
        </div>
      )}

      {uploadSuccess && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          {uploadSuccess}
        </div>
      )}

      {isLoading && <p className="text-sm text-slate-600">Loading documents...</p>}
      {isError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {extractApiError(error, "Failed to load case documents.")}
        </div>
      )}

      {data && data.items.length === 0 && (
        <p className="text-sm text-slate-500">No documents uploaded for this case yet.</p>
      )}

      {data && data.items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Filename</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Pages</th>
                <th className="px-4 py-2.5">Size</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <Link to={`/documents/${doc.id}`} className="hover:underline">
                      {doc.original_filename}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {doc.document_type.replace(/_/g, " ")}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {doc.page_count ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {formatBytes(doc.file_size_bytes)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                        PROCESSING_BADGE[doc.processing_status]
                      }`}
                    >
                      {doc.processing_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs space-x-3">
                    <Link
                      to={`/documents/${doc.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      View Extraction
                    </Link>
                    <button
                      type="button"
                      onClick={() => downloadDocumentApi(doc.id, doc.original_filename)}
                      className="text-slate-600 hover:text-slate-900 hover:underline"
                    >
                      Download
                    </button>
                    {canModify && doc.processing_status === "COMPLETED" && (
                      <button
                        type="button"
                        disabled={indexMutation.isPending}
                        onClick={() => indexMutation.mutate(doc.id)}
                        className="font-medium text-indigo-700 hover:underline disabled:opacity-50"
                      >
                        Index
                      </button>
                    )}
                    {canModify && doc.processing_status === "FAILED" && (
                      <button
                        type="button"
                        onClick={() => retryMutation.mutate(doc.id)}
                        className="font-medium text-amber-700 hover:underline"
                      >
                        Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
