"""
receipt_processing.py
---------------------
Sits between the OCR module and the database: takes whatever Gemini read off a
receipt and turns it into an accounting record we're willing to put in a
spreadsheet.

The division of labour matters. receipt_ocr/ only transcribes — it is told
explicitly not to do arithmetic, and it stays free of any tax knowledge so it
can be copied into another project. Everything numeric happens here, in plain
deterministic Python, for the same reason tax_rules.py gives: a figure that
ends up on a Ministry of Revenue filing should come from code you can read, not
from a language model's mental arithmetic.

Nothing here rejects a receipt. A shopkeeper photographing a faded handwritten
slip should still get a record; the accountant gets a list of warnings to
review instead of an error.
"""

from __future__ import annotations

from datetime import date

from ethiopian_calendar import format_ec, gc_to_ec, resolve_receipt_date
from tax_rules import CATEGORY_A_VAT_RATE

# Receipts round to the nearest cent, and OCR occasionally drops a trailing
# digit. Anything inside a cent is agreement; the VAT recomputation gets a
# looser birr of slack because vendors round VAT lines by hand.
EXACT_TOLERANCE = 0.02
VAT_TOLERANCE = 1.00


def _num(value) -> float | None:
    """Coerce an OCR value to a float, tolerating '17,250.00 ETB' style strings."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    cleaned = "".join(ch for ch in str(value) if ch.isdigit() or ch in ".-")
    try:
        return float(cleaned)
    except ValueError:
        return None


def _clean(value) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _normalize_vat_rate(rate: float | None) -> float | None:
    """Accept both 15 and 0.15 — the model reports whichever the receipt printed."""
    if rate is None:
        return None
    if rate > 1:
        return rate / 100
    return rate or None


def normalize_line_items(raw_items) -> list[dict]:
    """Clean line items and fill in whichever of qty/price/total is missing.

    Printed receipts routinely show "Cement 50kg x 50   13,500" with no unit
    price, so the unit price is divided out rather than left blank.
    """
    items = []
    for raw in raw_items or []:
        if not isinstance(raw, dict):
            continue

        description = _clean(raw.get("description")) or "Unlabelled item"
        qty = _num(raw.get("quantity"))
        unit_price = _num(raw.get("unit_price"))
        line_total = _num(raw.get("line_total"))

        if line_total is None and qty is not None and unit_price is not None:
            line_total = qty * unit_price
        elif unit_price is None and line_total is not None and qty:
            unit_price = line_total / qty
        elif qty is None and line_total is not None and unit_price:
            qty = line_total / unit_price

        if qty is None:
            qty = 1.0
        if unit_price is None and line_total is not None:
            unit_price = line_total
        if line_total is None and unit_price is not None:
            line_total = qty * unit_price

        if line_total is None:
            continue

        items.append({
            "description": description,
            "quantity": round(qty, 4),
            "unit_price": round(unit_price or 0.0, 2),
            "line_total": round(line_total, 2),
        })
    return items


def guess_direction(vendor_name: str | None, business_name: str | None) -> str:
    """Purchase unless the receipt was clearly issued by the business itself.

    Only a hint — the review card makes this a toggle, because a wrong guess
    flips input VAT into output VAT and inverts the net VAT payable.
    """
    if not vendor_name or not business_name:
        return "purchase"
    vendor = vendor_name.strip().lower()
    business = business_name.strip().lower()
    if vendor == business or vendor in business or business in vendor:
        return "sale"
    return "purchase"


def _figure_problems(receipt: dict) -> list[str]:
    """The three arithmetic reconciliations, as plain-English messages.

    Split out because two callers need them: the warning list an accountant
    reads, and the confidence score, which treats any disagreement here as
    evidence that a figure was misread.
    """
    problems: list[str] = []

    subtotal = receipt.get("subtotal")
    vat_amount = receipt.get("vat_amount")
    total = receipt.get("total")
    vat_rate = receipt.get("vat_rate")
    items = receipt.get("line_items") or []

    if items and subtotal is not None:
        items_sum = round(sum(i["line_total"] for i in items), 2)
        if abs(items_sum - subtotal) > EXACT_TOLERANCE:
            problems.append(
                f"Line items add up to ETB {items_sum:,.2f} but the printed subtotal "
                f"is ETB {subtotal:,.2f}."
            )

    if subtotal is not None and vat_amount is not None and total is not None:
        expected_total = round(subtotal + vat_amount, 2)
        if abs(expected_total - total) > EXACT_TOLERANCE:
            problems.append(
                f"Subtotal plus VAT comes to ETB {expected_total:,.2f} but the printed "
                f"total is ETB {total:,.2f}."
            )

    if subtotal is not None and vat_amount is not None:
        rate = vat_rate or CATEGORY_A_VAT_RATE
        expected_vat = round(subtotal * rate, 2)
        if abs(expected_vat - vat_amount) > VAT_TOLERANCE:
            problems.append(
                f"VAT of ETB {vat_amount:,.2f} is not {rate * 100:.0f}% of the subtotal "
                f"ETB {subtotal:,.2f} (that would be ETB {expected_vat:,.2f})."
            )

    return problems


def validate_receipt(receipt: dict) -> list[str]:
    """Re-derive every total in Python and report where the receipt disagrees.

    Returns plain-English warnings for the accountant, never an exception. The
    receipt is still worth keeping when the sums don't tie — that's precisely
    the receipt somebody needs to look at.
    """
    warnings: list[str] = _figure_problems(receipt)

    vat_amount = receipt.get("vat_amount")
    vat_rate = receipt.get("vat_rate")

    if vat_rate is not None and abs(vat_rate - CATEGORY_A_VAT_RATE) > 0.001:
        warnings.append(
            f"VAT rate reads {vat_rate * 100:.1f}%, not the standard "
            f"{CATEGORY_A_VAT_RATE * 100:.0f}%."
        )

    if receipt.get("total") is None:
        warnings.append("No total could be read — enter it by hand before saving.")

    if vat_amount is not None and not receipt.get("vendor_tin"):
        warnings.append(
            "VAT is charged but no supplier TIN was captured. A VAT invoice without "
            "a TIN cannot support an input VAT claim."
        )

    return warnings


def normalize_ocr_confidence(value) -> str:
    """Collapse whatever the model said about legibility into high or low.

    Anything other than an explicit "high" is treated as low, so a missing or
    unexpected value errs towards asking a human to look.
    """
    return "high" if _clean(value) == "high" else "low"


def score_confidence(receipt: dict, *, reviewed: bool = False) -> tuple[str, str | None]:
    """Judge how far the extracted receipt can be trusted: "high" or "low".

    Deliberately not the model's own opinion. A language model that misreads a
    smudged 3 as an 8 does not know it did, so self-reported confidence says
    little. What does say something is whether the extraction holds together:
    a receipt whose figures reconcile to the cent was demonstrably read well,
    and one missing its total demonstrably was not.

    What the picture looked like still counts for something rules cannot see,
    so two signals from the model come in as well: whether the page was
    handwritten, and whether it was legible. The first is an observation and
    carries real weight — nobody should sign off figures copied out of Amharic
    handwriting without looking at the paper. The second is the model's opinion
    of itself and is treated as a hint only, since a model that guessed at a
    smudged digit tends to report high anyway.

    Both are dropped once the accountant has reviewed the receipt, because at
    that point a person has held the paper and how the photo looked stops
    mattering — which is what lets a checked receipt clear itself instead of
    wearing a label forever. Note that `reviewed` is not the same as the
    receipt's "confirmed" status: confirming is what the shopkeeper's send
    button does, and a shopkeeper vouching for their own photo proves nothing.

    Returns the label and, when it is low, the single most important reason.
    """
    reasons: list[str] = []

    if receipt.get("total") is None:
        reasons.append("No total could be read")
    if _figure_problems(receipt):
        reasons.append("The printed figures do not add up")
    if receipt.get("receipt_date_gc") is None:
        reasons.append("No usable date could be read")
    if receipt.get("vat_amount") is not None and not receipt.get("vendor_tin"):
        reasons.append("VAT charged with no supplier TIN")
    if not reviewed:
        if receipt.get("document_type") == "handwritten":
            reasons.append("Handwritten — the figures were read off handwriting")
        if normalize_ocr_confidence(receipt.get("ocr_confidence")) == "low":
            reasons.append("The photo was hard to read")

    return ("low", reasons[0]) if reasons else ("high", None)


def build_receipt_record(
    fields: dict,
    *,
    business_name: str | None = None,
    today: date | None = None,
) -> dict:
    """Turn raw OCR fields into a normalized, dated, validated receipt record.

    The returned dict maps directly onto the Receipt model plus a `warnings`
    list and the display-only `receipt_date_ec` string.
    """
    subtotal = _num(fields.get("subtotal"))
    vat_amount = _num(fields.get("vat_amount"))
    total = _num(fields.get("total"))
    vat_rate = _normalize_vat_rate(_num(fields.get("vat_rate")))
    items = normalize_line_items(fields.get("line_items"))

    # Fill in a missing leg only where it follows arithmetically from the other
    # two. Anything less certain than that is left blank and flagged instead.
    if subtotal is None and total is not None and vat_amount is not None:
        subtotal = round(total - vat_amount, 2)
    elif total is None and subtotal is not None and vat_amount is not None:
        total = round(subtotal + vat_amount, 2)
    elif subtotal is None and vat_amount is None and total is not None and not items:
        subtotal = total

    if subtotal is None and items:
        subtotal = round(sum(i["line_total"] for i in items), 2)

    resolved = resolve_receipt_date(
        _clean(fields.get("receipt_date_raw")),
        _clean(fields.get("date_calendar")),
        today=today,
    )

    vendor_name = _clean(fields.get("vendor_name"))
    record = {
        "vendor_name": vendor_name,
        "vendor_name_local": _clean(fields.get("vendor_name_local")),
        "vendor_tin": _clean(fields.get("vendor_tin")),
        "receipt_number": _clean(fields.get("receipt_number")),
        "fs_number": _clean(fields.get("fs_number")),
        "payer_or_payee": _clean(fields.get("payer_or_payee")),
        "receipt_date_raw": _clean(fields.get("receipt_date_raw")),
        "receipt_date_gc": resolved["date_gc"],
        "receipt_date_ec": format_ec(resolved["date_ec"]),
        "date_calendar": resolved["calendar"],
        "currency": _clean(fields.get("currency")) or "ETB",
        "subtotal": subtotal,
        "vat_rate": vat_rate,
        "vat_amount": vat_amount,
        "withholding_amount": _num(fields.get("withholding_amount")),
        "total": total,
        "line_items": items,
        "document_type": _clean(fields.get("document_type")) or "cash_receipt",
        "ocr_confidence": normalize_ocr_confidence(fields.get("confidence")),
        "direction": guess_direction(vendor_name, business_name),
        "raw_text": _clean(fields.get("raw_text")),
    }

    warnings = validate_receipt(record)
    if resolved["warning"]:
        warnings.insert(0, resolved["warning"])
    if record["receipt_date_gc"] is None:
        warnings.append("No usable date was found — set one before exporting.")

    record["confidence"], record["confidence_reason"] = score_confidence(record)
    record["warnings"] = warnings
    return record


def receipt_to_dict(receipt, line_items: list[dict], warnings: list[str]) -> dict:
    """Serialize a Receipt row for the API, deriving the Ethiopian date on read."""
    ec = gc_to_ec(receipt.receipt_date_gc) if receipt.receipt_date_gc else None
    return {
        "id": receipt.id,
        "business_id": receipt.business_id,
        "receipt_path": receipt.receipt_path,
        "vendor_name": receipt.vendor_name,
        "vendor_name_local": receipt.vendor_name_local,
        "vendor_tin": receipt.vendor_tin,
        "receipt_number": receipt.receipt_number,
        "fs_number": receipt.fs_number,
        "payer_or_payee": receipt.payer_or_payee,
        "receipt_date_raw": receipt.receipt_date_raw,
        "receipt_date_gc": receipt.receipt_date_gc.isoformat() if receipt.receipt_date_gc else None,
        "receipt_date_ec": format_ec(ec),
        "date_calendar": receipt.date_calendar,
        "currency": receipt.currency,
        "subtotal": receipt.subtotal,
        "vat_rate": receipt.vat_rate,
        "vat_amount": receipt.vat_amount,
        "withholding_amount": receipt.withholding_amount,
        "total": receipt.total,
        "document_type": receipt.document_type,
        "direction": receipt.direction,
        "status": receipt.status,
        "confidence": receipt.confidence,
        "confidence_reason": receipt.confidence_reason,
        "ocr_confidence": receipt.ocr_confidence,
        "reviewed_at": receipt.reviewed_at.isoformat() if receipt.reviewed_at else None,
        # When the photo was sent, as opposed to the date printed on the paper.
        # A shopkeeper's history is ordered by this; a tax period is not.
        "created_at": receipt.created_at.isoformat() if receipt.created_at else None,
        "line_items": line_items,
        "warnings": warnings,
        "raw_text": receipt.raw_text,
    }
