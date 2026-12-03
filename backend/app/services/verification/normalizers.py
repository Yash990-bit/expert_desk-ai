"""Deterministic normalization functions for dates, monetary amounts, identifiers, and text."""

import re
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any

_AMBIGUOUS_DMY_RE = re.compile(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$")
_ISO_DATE_RE = re.compile(r"^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$")

_CURRENCY_PREFIXES: list[tuple[str, str]] = [
    ("INR", "INR"),
    ("RS.", "INR"),
    ("RS", "INR"),
    ("₹", "INR"),
    ("USD", "USD"),
    ("$", "USD"),
    ("EUR", "EUR"),
    ("€", "EUR"),
    ("GBP", "GBP"),
    ("£", "GBP"),
]


@dataclass(frozen=True)
class NormalizedDate:
    """Result of normalizing a raw date value."""

    original: Any
    normalized: date | None
    is_valid: bool
    error: str | None = None


@dataclass(frozen=True)
class NormalizedAmount:
    """Result of normalizing a monetary amount using Decimal."""

    original: Any
    amount: Decimal | None
    currency: str | None
    is_valid: bool
    error: str | None = None


def normalize_date(raw: Any) -> NormalizedDate:
    """Normalize a date into a date-only object without guessing ambiguous formats."""
    if raw is None:
        return NormalizedDate(original=None, normalized=None, is_valid=False, error="Missing date.")

    if isinstance(raw, datetime):
        return NormalizedDate(original=raw.isoformat(), normalized=raw.date(), is_valid=True)

    if isinstance(raw, date):
        return NormalizedDate(original=raw.isoformat(), normalized=raw, is_valid=True)

    text = str(raw).strip()
    if not text:
        return NormalizedDate(original=raw, normalized=None, is_valid=False, error="Empty date.")

    iso_match = _ISO_DATE_RE.match(text)
    if iso_match:
        y, m, d = map(int, iso_match.groups())
        try:
            return NormalizedDate(original=text, normalized=date(y, m, d), is_valid=True)
        except ValueError as exc:
            return NormalizedDate(original=text, normalized=None, is_valid=False, error=str(exc))

    dmy_match = _AMBIGUOUS_DMY_RE.match(text)
    if dmy_match:
        p1, p2, year = map(int, dmy_match.groups())
        if p1 <= 12 and p2 <= 12 and p1 != p2:
            return NormalizedDate(
                original=text,
                normalized=None,
                is_valid=False,
                error=f"Ambiguous numeric date '{text}' (could be DD/MM/YYYY or MM/DD/YYYY).",
            )
        # If p1 > 12, must be DD/MM/YYYY; if p2 > 12, must be MM/DD/YYYY; if p1 == p2, both equal
        day, month = (p2, p1) if (p2 > 12 and p1 <= 12) else (p1, p2)
        try:
            return NormalizedDate(original=text, normalized=date(year, month, day), is_valid=True)
        except ValueError as exc:
            return NormalizedDate(original=text, normalized=None, is_valid=False, error=str(exc))

    for fmt in ("%d %b %Y", "%d %B %Y"):
        try:
            parsed = datetime.strptime(text, fmt).date()
            return NormalizedDate(original=text, normalized=parsed, is_valid=True)
        except ValueError:
            continue

    return NormalizedDate(
        original=text,
        normalized=None,
        is_valid=False,
        error=f"Unrecognized date format '{text}'.",
    )


def normalize_amount(raw: Any) -> NormalizedAmount:
    """Normalize a monetary value into a 2-decimal-place Decimal and optional currency."""
    if raw is None:
        return NormalizedAmount(original=None, amount=None, currency=None, is_valid=False, error="Missing amount.")

    if isinstance(raw, bool):
        return NormalizedAmount(original=raw, amount=None, currency=None, is_valid=False, error="Invalid numeric amount.")

    if isinstance(raw, (int, float, Decimal)):
        try:
            dec = Decimal(str(raw)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            return NormalizedAmount(original=raw, amount=dec, currency=None, is_valid=True)
        except InvalidOperation:
            return NormalizedAmount(original=raw, amount=None, currency=None, is_valid=False, error="Invalid numeric amount.")

    text = str(raw).strip()
    if not text:
        return NormalizedAmount(original=raw, amount=None, currency=None, is_valid=False, error="Empty amount.")

    upper = text.upper()
    detected_currency: str | None = None
    cleaned = upper
    for marker, code in _CURRENCY_PREFIXES:
        if marker in cleaned:
            detected_currency = code
            cleaned = cleaned.replace(marker, "")
            break

    cleaned = cleaned.replace(",", "").strip()
    if not re.fullmatch(r"-?\d+(?:\.\d+)?", cleaned):
        return NormalizedAmount(
            original=text,
            amount=None,
            currency=detected_currency,
            is_valid=False,
            error=f"Invalid monetary amount '{text}'.",
        )

    try:
        dec = Decimal(cleaned).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return NormalizedAmount(
            original=text,
            amount=dec,
            currency=detected_currency,
            is_valid=True,
        )
    except InvalidOperation:
        return NormalizedAmount(
            original=text,
            amount=None,
            currency=detected_currency,
            is_valid=False,
            error=f"Invalid monetary amount '{text}'.",
        )


def normalize_registration_number(raw: Any) -> str | None:
    """Normalize vehicle registration numbers by stripping spaces/hyphens and uppercasing."""
    if raw is None:
        return None
    cleaned = re.sub(r"[\s\-]+", "", str(raw)).upper()
    return cleaned or None


def normalize_identifier(raw: Any) -> str | None:
    """Normalize policy/claim/reference identifiers by removing whitespace and uppercasing."""
    if raw is None:
        return None
    cleaned = re.sub(r"\s+", "", str(raw)).upper()
    return cleaned or None


def normalize_text(raw: Any) -> str | None:
    """Normalize free text by trimming, collapsing spaces, and lowercasing."""
    if raw is None:
        return None
    cleaned = re.sub(r"\s+", " ", str(raw).strip()).lower()
    return cleaned or None
