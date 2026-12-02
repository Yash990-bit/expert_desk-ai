export type DocumentProcessingStatus =
  | "UPLOADED"
  | "VALIDATING"
  | "QUEUED"
  | "PROCESSING"
  | "CLASSIFIED"
  | "EXTRACTED"
  | "COMPLETED"
  | "FAILED";

export type DocumentType =
  | "MOTOR_INSURANCE_POLICY"
  | "CLAIM_FORM"
  | "REPAIR_ESTIMATE"
  | "REPAIR_INVOICE"
  | "POLICE_REPORT"
  | "VEHICLE_REGISTRATION_CERTIFICATE"
  | "IDENTITY_DOCUMENT"
  | "ACCIDENT_REPORT"
  | "OTHER"
  | "UNKNOWN";

export interface ClaimDocument {
  id: string;
  case_id: string;
  uploaded_by: string;
  original_filename: string;
  mime_type: string;
  file_extension: string;
  file_size_bytes: number;
  sha256_hash: string;
  document_type: DocumentType;
  classification_confidence: number | null;
  processing_status: DocumentProcessingStatus;
  page_count: number | null;
  processing_error: string | null;
  created_at: string;
  updated_at: string;
  processed_at: string | null;
}

export interface DocumentListResponse {
  items: ClaimDocument[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface FieldSourceProvenance {
  document_id: string;
  page_number: number | null;
  text: string | null;
  element_id: string | null;
  bounding_box: number[] | null;
}

export interface ExtractedFieldWithProvenance {
  field_name: string;
  value: string | number | null;
  raw_value: string | null;
  source: FieldSourceProvenance | null;
  validation_status: "VALID" | "INVALID_FORMAT" | "MISSING";
  validation_error: string | null;
}

export interface DoclingTable {
  table_id: string;
  page_number: number | null;
  headers: string[];
  rows: string[][];
}

export interface DocumentExtractionResponse {
  document_id: string;
  case_id: string;
  original_filename: string;
  document_type: DocumentType;
  classification_confidence: number | null;
  processing_status: DocumentProcessingStatus;
  page_count: number | null;
  extracted_text: string | null;
  structured_content: {
    layout?: {
      page_count?: number;
      tables?: DoclingTable[];
    };
    classification?: {
      document_type: string;
      confidence: number;
      evidence: Array<{ text: string; page_number: number | null; matched_keyword: string }>;
      method: string;
    };
    extraction?: {
      schema_name: string | null;
      fields: ExtractedFieldWithProvenance[];
      validated_data: Record<string, unknown>;
      validation_issues: Array<{ field: string; error: string }>;
    };
  } | null;
  extraction_metadata: Record<string, unknown> | null;
  processing_error: string | null;
  processed_at: string | null;
}
