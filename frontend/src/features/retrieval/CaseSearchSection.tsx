import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { extractApiError } from "../../services/api";
import { searchCaseApi } from "../../services/retrievalApi";
import type { RetrievalMode, SearchResponse } from "../../types/retrieval";

const QUICK_PROMPTS = [
  "What is the policy expiry date?",
  "Is collision repair covered?",
  "What deductible applies?",
  "Does the vehicle number match?",
];

const MODE_OPTIONS: Array<{ value: RetrievalMode; label: string }> = [
  { value: "hybrid", label: "Best Match" },
  { value: "dense", label: "By Meaning" },
  { value: "bm25", label: "Exact Words" },
];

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
      setSearchError("Enter a question or keyword to search.");
      return;
    }
    searchMutation.mutate();
  };

  return (
    <section className="space-y-6 rounded-3xl border border-[#1f1b16]/10 bg-white p-6 sm:p-7 shadow-[0_8px_28px_rgba(31,27,22,0.04)]">
      <div>
        <h2 className="font-display text-2xl font-medium text-[#162e26]">
          Policy &amp; Claim Search
        </h2>
        <p className="mt-1 text-xs text-[#7b7266]">
          Ask a question or search for any clause, vehicle number, or repair amount across uploaded PDFs.
        </p>
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {QUICK_PROMPTS.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => setQuery(sample)}
            className="rounded-full border border-[#1f1b16]/10 bg-[#f7f4ee] px-3 py-1 text-xs text-[#5e554a] transition-colors hover:bg-[#efe9df] hover:text-[#162e26]"
          >
            {sample}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[260px] flex-1">
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b7266]"
            >
              <circle cx="9" cy="9" r="6" />
              <path d="M13.5 13.5L17 17" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. What is the vehicle registration number or policy expiry date?"
              className="h-11 w-full rounded-full border border-[#1f1b16]/12 bg-[#f7f4ee]/60 pl-10 pr-4 text-sm text-[#1f1b16] placeholder:text-[#7b7266] focus:border-[#0f5c54] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={searchMutation.isPending}
            className="inline-flex h-11 items-center rounded-full bg-[#0f5c54] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0b4842] disabled:opacity-50"
          >
            {searchMutation.isPending ? "Searching..." : "Search"}
          </button>
        </div>

        {/* Mode Pills & Refine Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-[#7b7266]">
              Search style:
            </span>
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRetrievalMode(opt.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  retrievalMode === opt.value
                    ? "bg-[#162e26] text-white"
                    : "bg-[#f7f4ee] text-[#5e554a] hover:bg-[#efe9df]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setRerank((prev) => !prev)}
            aria-pressed={rerank}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              rerank
                ? "bg-[#e6f5ec] text-[#0f5c54]"
                : "bg-[#f7f4ee] text-[#7b7266] hover:bg-[#efe9df]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                rerank ? "bg-[#0f5c54]" : "bg-[#7b7266]"
              }`}
            />
            Refine top matches
          </button>
        </div>
      </form>

      {searchError && (
        <div className="rounded-2xl border border-[#b94a48]/25 bg-[#fdf2f2] px-4 py-3 text-xs font-medium text-[#9b2c25]">
          {searchError}
        </div>
      )}

      {searchResult && (
        <div className="space-y-4 border-t border-[#1f1b16]/8 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7b7266]">
            <span>
              {searchResult.results.length}{" "}
              {searchResult.results.length === 1 ? "match" : "matches"} found
            </span>
            <span>{searchResult.duration_ms} ms</span>
          </div>

          {searchResult.results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1f1b16]/20 bg-[#fdfbf7] p-6 text-center text-sm text-[#5e554a]">
              No matching passages found. Make sure your claim PDFs have been uploaded and processed.
            </div>
          ) : (
            <div className="space-y-3">
              {searchResult.results.map((item) => (
                <div
                  key={item.chunk_id}
                  className="space-y-2.5 rounded-2xl border border-[#1f1b16]/10 bg-[#fdfbf7] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/documents/${item.document_id}`}
                        className="font-semibold text-[#0f5c54] hover:underline"
                      >
                        {item.original_filename}
                      </Link>
                      <span className="rounded-full bg-[#efe9df] px-2.5 py-0.5 text-[11px] font-medium text-[#162e26]">
                        {item.document_type.replace(/_/g, " ")}
                      </span>
                    </div>

                    {item.page_start !== null && (
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#5e554a] border border-[#1f1b16]/10">
                        Page {item.page_start}
                        {item.page_end && item.page_end !== item.page_start
                          ? `–${item.page_end}`
                          : ""}
                      </span>
                    )}
                  </div>

                  {item.heading_context && (
                    <p className="text-xs font-semibold text-[#162e26]">
                      {item.heading_context}
                    </p>
                  )}

                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1f1b16]">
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
