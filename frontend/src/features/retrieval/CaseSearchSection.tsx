import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { extractApiError } from "../../services/api";
import { searchCaseApi } from "../../services/retrievalApi";
import type { RetrievalMode, SearchResponse } from "../../types/retrieval";

export function CaseSearchSection({ caseId }: { caseId: string }) {
  const [query, setQuery] = useState("");
  const [retrievalMode, setRetrievalMode] = useState<RetrievalMode>("hybrid");
  const [rerank, setRerank] = useState(true);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);

  const searchMutation = useMutation({
    mutationFn: () =>
      searchCaseApi(caseId, {
        query: query.trim(),
        top_k: 5,
        retrieval_mode: retrievalMode,
        rerank,
      }),
    onSuccess: (data) => {
      setSearchError(null);
      setSearchResult(data);
    },
    onError: (err) => {
      setSearchError(extractApiError(err, "Search failed."));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    if (!query.trim()) {
      setSearchError("Enter a search query.");
      return;
    }
    searchMutation.mutate();
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Evidence Search (Policy &amp; Claim Documents)
        </h2>
        <p className="text-xs text-slate-500">
          Search indexed documents in this case using dense vectors, BM25 lexical matching, or RRF hybrid retrieval.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. What is the vehicle registration number or policy expiry date?"
          className="min-w-[260px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        />

        <select
          value={retrievalMode}
          onChange={(e) => setRetrievalMode(e.target.value as RetrievalMode)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
        >
          <option value="hybrid">Hybrid (RRF)</option>
          <option value="dense">Dense (Qdrant)</option>
          <option value="bm25">BM25 (Lexical)</option>
        </select>

        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={rerank}
            onChange={(e) => setRerank(e.target.checked)}
            className="rounded border-slate-300"
          />
          Rerank
        </label>

        <button
          type="submit"
          disabled={searchMutation.isPending}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {searchMutation.isPending ? "Searching..." : "Search"}
        </button>
      </form>

      {searchError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {searchError}
        </div>
      )}

      {searchResult && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Mode: <strong>{searchResult.retrieval_mode}</strong> · Candidates:{" "}
              {searchResult.total_candidates} · Reranked:{" "}
              <strong>{searchResult.reranked ? "Yes" : "No"}</strong>
              {searchResult.rerank_note ? ` (${searchResult.rerank_note})` : ""}
            </span>
            <span>{searchResult.duration_ms} ms</span>
          </div>

          {searchResult.results.length === 0 ? (
            <p className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              No matching passages found. Make sure completed documents have been indexed.
            </p>
          ) : (
            <div className="space-y-3">
              {searchResult.results.map((item) => (
                <div
                  key={item.chunk_id}
                  className="rounded-md border border-slate-200 bg-slate-50 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/documents/${item.document_id}`}
                        className="font-semibold text-slate-900 hover:underline"
                      >
                        {item.original_filename}
                      </Link>
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] text-slate-700">
                        {item.document_type.replace(/_/g, " ")}
                      </span>
                      {item.page_start !== null && (
                        <span className="text-slate-600">
                          Page {item.page_start}
                          {item.page_end && item.page_end !== item.page_start
                            ? `–${item.page_end}`
                            : ""}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-slate-600 space-x-2">
                      {item.dense_score !== null && (
                        <span>dense={item.dense_score.toFixed(3)}</span>
                      )}
                      {item.bm25_score !== null && (
                        <span>bm25={item.bm25_score.toFixed(3)}</span>
                      )}
                      {item.rrf_score !== null && (
                        <span>rrf={item.rrf_score.toFixed(4)}</span>
                      )}
                      {item.rerank_score !== null && (
                        <span>rerank={item.rerank_score.toFixed(3)}</span>
                      )}
                    </div>
                  </div>

                  {item.heading_context && (
                    <p className="text-xs font-medium text-slate-700">
                      Section: {item.heading_context}
                    </p>
                  )}

                  <p className="whitespace-pre-wrap text-sm text-slate-800">
                    {item.retrieved_text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
