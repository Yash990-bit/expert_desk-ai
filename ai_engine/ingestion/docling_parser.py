"""Docling-based PDF parsing with structure, table, page, and bounding-box preservation."""

import time
from functools import lru_cache
from pathlib import Path
from typing import Any

from docling.datamodel.accelerator_options import AcceleratorDevice, AcceleratorOptions
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions
from docling.document_converter import DocumentConverter, PdfFormatOption


class DocumentParsingError(Exception):
    """Raised when Docling fails to parse or validate a PDF document."""


@lru_cache(maxsize=2)
def _get_converter(do_table_structure: bool = True) -> DocumentConverter:
    """Cache DocumentConverter instance so layout/table models load once."""
    accelerator_options = AcceleratorOptions(
        num_threads=4,
        device=AcceleratorDevice.CPU,
    )
    pipeline_options = PdfPipelineOptions(
        do_ocr=False,
        do_table_structure=do_table_structure,
        accelerator_options=accelerator_options,
    )
    return DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline_options)
        }
    )


def parse_pdf_with_docling(pdf_path: Path, document_id: str) -> dict[str, Any]:
    """Parse a PDF file using Docling and return normalized structured output."""
    if not pdf_path.exists() or not pdf_path.is_file():
        raise DocumentParsingError("Source PDF file does not exist.")

    started = time.perf_counter()
    try:
        converter = _get_converter(do_table_structure=True)
        result = converter.convert(str(pdf_path))
        doc = result.document
    except Exception as first_exc:
        try:
            fallback_converter = _get_converter(do_table_structure=False)
            result = fallback_converter.convert(str(pdf_path))
            doc = result.document
        except Exception as exc:
            raise DocumentParsingError(
                f"Docling conversion failed: {first_exc}; fallback failed: {exc}"
            ) from exc

    page_count = len(doc.pages) if getattr(doc, "pages", None) else 0
    if page_count == 0:
        raise DocumentParsingError("Parsed PDF contains zero pages.")

    elements: list[dict[str, Any]] = []
    for idx, item in enumerate(getattr(doc, "texts", []) or [], start=1):
        text_val = (getattr(item, "text", None) or "").strip()
        if not text_val:
            continue
        label = getattr(item, "label", None)
        element_type = str(getattr(label, "value", label) if label else "text")
        prov_list = getattr(item, "prov", None) or []
        first_prov = prov_list[0] if prov_list else None
        page_no = getattr(first_prov, "page_no", None) if first_prov else None
        bbox_obj = getattr(first_prov, "bbox", None) if first_prov else None
        bbox = list(bbox_obj.as_tuple()) if bbox_obj is not None else None

        elements.append(
            {
                "element_id": f"element-{idx}",
                "element_type": element_type,
                "text": text_val,
                "page_number": page_no,
                "bounding_box": bbox,
            }
        )

    tables: list[dict[str, Any]] = []
    for t_idx, table in enumerate(getattr(doc, "tables", []) or [], start=1):
        prov_list = getattr(table, "prov", None) or []
        first_prov = prov_list[0] if prov_list else None
        page_no = getattr(first_prov, "page_no", None) if first_prov else None
        bbox_obj = getattr(first_prov, "bbox", None) if first_prov else None
        bbox = list(bbox_obj.as_tuple()) if bbox_obj is not None else None

        headers: list[str] = []
        rows: list[list[str]] = []
        try:
            df = table.export_to_dataframe(doc=doc)
            headers = [str(col) for col in df.columns.tolist()]
            rows = [[str(cell) for cell in row] for row in df.values.tolist()]
        except Exception:
            headers = []
            rows = []

        tables.append(
            {
                "table_id": f"table-{t_idx}",
                "page_number": page_no,
                "bounding_box": bbox,
                "headers": headers,
                "rows": rows,
            }
        )

    try:
        markdown_text = doc.export_to_markdown() or ""
    except Exception:
        markdown_text = "\n".join(el["text"] for el in elements)

    if not markdown_text.strip() and elements:
        markdown_text = "\n".join(el["text"] for el in elements)

    duration_ms = round((time.perf_counter() - started) * 1000, 2)

    return {
        "document_id": document_id,
        "page_count": page_count,
        "extracted_text": markdown_text,
        "elements": elements,
        "tables": tables,
        "metadata": {
            "parser": "docling",
            "element_count": len(elements),
            "table_count": len(tables),
            "processing_duration_ms": duration_ms,
        },
    }
