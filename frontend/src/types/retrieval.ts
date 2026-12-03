export type RetrievalMode = "dense" | "bm25" | "hybrid";

export type DocumentIndexingStatus =
  | "PENDING"
  | "PROCESSING"
  | "INDEXED"
  | "FAILED"
  | "DELETING";

export interface SearchRequest {
  query: string;
  top_k?: number;
  retrieval_mode: RetrievalMode;
  rerank: boolean;
}

export interface SearchResultItem {
  chunk_id: string;
  document_id: string;
  case_id: string;
  original_filename: string;
  document_type: string;
  page_start: number | null;
  page_end: number | null;
  source_element_ids: string[];
  chunk_type: string;
  heading_context: string | null;
  retrieved_text: string;
  retrieval_mode: RetrievalMode;
  dense_rank: number | null;
  bm25_rank: number | null;
  dense_score: number | null;
  bm25_score: number | null;
  rrf_score: number | null;
  rerank_score: number | null;
  reranked: boolean;
}

export interface SearchResponse {
  query: string;
  retrieval_mode: RetrievalMode;
  reranked: boolean;
  rerank_note: string | null;
  total_candidates: number;
  duration_ms: number;
  results: SearchResultItem[];
}

export interface DocumentIndexStatusResponse {
  document_id: string;
  case_id: string;
  indexing_status: DocumentIndexingStatus;
  chunk_count: number;
  embedding_model: string | null;
  indexed_at: string | null;
  indexing_error: string | null;
}
