import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { extractApiError } from "../../services/api";
import {
  downloadDocumentApi,
  getDocumentExtractionApi,
  retryDocumentProcessingApi,
} from "../../services/documentsApi";

export function DocumentDetailPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["document-extraction", documentId],
    queryFn: () => getDocumentExtractionApi(documentId!),
    enabled: Boolean(documentId),
    refetchInterval: (query) => {
      const st = query.state.data?.processing_status;
      return st && !["COMPLETED", "FAILED"].includes(st) ? 2500 : false;
    },
  });

  const retryMutation = useMutation({
    mutationFn: () => retryDocumentProcessingApi(documentId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["document-extraction", documentId],
      });
    },
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading document details...</p>;
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {extractApiError(error, "Document not found or access denied.")}
        </div>
        <Link to="/cases" className="text-sm font-medium text-slate-700 hover:underline">
          Back to Cases
        </Link>
      </div>
    );
  }

  if (!data) return null;

  const fields = data.structured_content?.extraction?.fields ?? [];
  const extractedFields = fields.filter((f) => f.validation_status !== "MISSING");
  const missingFields = fields.filter((f) => f.validation_status === "MISSING");
  const tables = data.structured_content?.layout?.tables ?? [];
  const classification = data.structured_content?.classification;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to={`/cases/${data.case_id}`}
            className="text-xs font-medium text-slate-600 hover:underline"
          >
            &larr; Back to Case
          </Link>
          <h1 className="mt-1 text-xl font-semibold text-slate-900">
            {data.original_filename}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Type: {data.document_type.replace(/_/g, " ")}
            {data.classification_confidence !== null
              ? ` (Confidence: ${Math.round(data.classification_confidence * 100)}%)`
              : ""}
            {" · "}Pages: {data.page_count ?? "—"}
            {" · "}Status: {data.processing_status}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => downloadDocumentApi(data.document_id, data.original_filename)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Download PDF
          </button>
          <button
            type="button"
            disabled={retryMutation.isPending}
            onClick={() => retryMutation.mutate()}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {retryMutation.isPending ? "Queuing..." : "Reprocess"}
          </button>
        </div>
      </div>

      {data.processing_error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Processing Error: {data.processing_error}
        </div>
      )}

      {classification && classification.evidence.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">Classification Evidence</h2>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {classification.evidence.map((ev, idx) => (
              <li key={idx}>
                <span className="font-medium text-slate-800">[{ev.matched_keyword}]</span>{" "}
                {ev.text}
                {ev.page_number ? ` (Page ${ev.page_number})` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Extracted Information &amp; Source Provenance
        </h2>

        {fields.length === 0 ? (
          <p className="text-sm text-slate-500">
            No structured schema fields available for this document type yet.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Field</th>
                    <th className="px-4 py-2">Extracted Value</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Page</th>
                    <th className="px-4 py-2">Supporting Source Text</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {extractedFields.map((f) => (
                    <tr key={f.field_name}>
                      <td className="px-4 py-2.5 font-medium text-slate-800">
                        {f.field_name.replace(/_/g, " ")}
                      </td>
                      <td className="px-4 py-2.5 text-slate-900">
                        {f.value !== null ? String(f.value) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <span
                          className={
                            f.validation_status === "VALID"
                              ? "text-emerald-700 font-medium"
                              : "text-amber-700 font-medium"
                          }
                        >
                          {f.validation_status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {f.source?.page_number ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 max-w-md truncate">
                        {f.source?.text ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {missingFields.length > 0 && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <span className="font-medium text-slate-800">Missing fields (not fabricated): </span>
                {missingFields.map((f) => f.field_name.replace(/_/g, " ")).join(", ")}
              </div>
            )}
          </>
        )}
      </section>

      {tables.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Extracted Tables ({tables.length})
          </h2>
          {tables.map((tbl) => (
            <div key={tbl.table_id} className="space-y-2">
              <p className="text-xs font-medium text-slate-500">
                {tbl.table_id} {tbl.page_number ? `(Page ${tbl.page_number})` : ""}
              </p>
              <div className="overflow-x-auto rounded border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-medium text-slate-600">
                    <tr>
                      {tbl.headers.map((h, i) => (
                        <th key={i} className="px-3 py-2">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tbl.rows.map((r, rIdx) => (
                      <tr key={rIdx}>
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 text-slate-800">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      )}

      {data.extracted_text && (
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">Extracted Text (Docling)</h2>
          <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded bg-slate-50 p-4 text-xs text-slate-700">
            {data.extracted_text}
          </pre>
        </section>
      )}
    </div>
  );
}
