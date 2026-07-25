"""
main.py
-------
The actual web server. Run it with:
    uvicorn main:app --reload

Endpoints:
  POST /businesses         -> create a client business
  GET  /businesses         -> list all client businesses
  POST /parse              -> take raw text, return structured items (not saved yet)
  POST /upload-receipt     -> save a receipt photo, OCR its fields, stage a draft
  POST /receipts/{id}/confirm -> post a receipt to the ledger (what the client's send does)
  POST /receipts/{id}/review  -> the accountant marks a receipt checked against the paper
  GET  /receipts           -> list scanned receipts for one business
  GET  /receipts/{id}/excel   -> download one receipt as a spreadsheet
  GET  /exports/periods    -> selectable export periods in both calendars
  GET  /exports/workbook   -> download the VAT/WHT/journal/ledger filing pack
  POST /entries            -> save structured items to one business's ledger
  GET  /entries            -> list entries for one business
  GET  /ledger/summary     -> grouped-by-day stats for one business
  GET  /ledger/activity    -> newest-first feed of what the client logged
  GET  /ledger/workbook    -> the filing pack as JSON, for the spreadsheet view
  GET  /ledger/tax-summary -> tax-ready summary for one business
  GET  /ledger/receivables -> sold vs collected gap for one business
  POST /api/telebirr/webhook -> Telebirr payment notification (production webhook)
"""

import json
import os
import uuid
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
import statistics

from fastapi import FastAPI, Depends, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

from database import init_db, get_db, LedgerEntry, Business, Receipt
from ethiopian_calendar import (
    MONTH_NAMES as EC_MONTH_NAMES,
    ec_month_bounds,
    ethiopian_fiscal_year,
    fiscal_year_bounds,
    gc_to_ec,
)
from excel_export import build_period_workbook, build_receipt_workbook, safe_filename
from parser import infer_entry_type, parse_entry
from receipt_ocr import GeminiOcrError, extract_receipt_fields
from receipt_processing import (
    build_receipt_record,
    receipt_to_dict,
    score_confidence,
    validate_receipt,
)
from tax_rules import calculate_category_b_tax, calculate_category_a_vat
from workbook_model import build_workbook_model, sheet_to_dict

app = FastAPI(title="Mastawesha API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    # So the browser can read the server-chosen .xlsx filename off a download.
    expose_headers=["Content-Disposition"],
)

os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


@app.on_event("startup")
def on_startup():
    init_db()


class ParseRequest(BaseModel):
    text: str


class ParsedItem(BaseModel):
    name: str
    qty: float
    price: float


class SaveEntriesRequest(BaseModel):
    business_id: int
    raw_text: str
    items: List[ParsedItem]
    # Left unset by the client portal, which has no Sale/Payment toggle —
    # the wording of raw_text decides instead.
    entry_type: Optional[str] = None
    receipt_path: Optional[str] = None


class BusinessCreate(BaseModel):
    name: str
    tax_category: str = "B"


class TelebirrWebhookPayload(BaseModel):
    business_id: int
    transaction_amount: float
    transaction_id: str
    sender_name: str
    status: str


class ReceiptLineItemPayload(BaseModel):
    description: str = "Unlabelled item"
    quantity: float = 1.0
    unit_price: float = 0.0
    line_total: float = 0.0


class ReceiptConfirmRequest(BaseModel):
    """The receipt as the accountant left it after reviewing the OCR result."""
    vendor_name: Optional[str] = None
    vendor_name_local: Optional[str] = None
    vendor_tin: Optional[str] = None
    receipt_number: Optional[str] = None
    fs_number: Optional[str] = None
    payer_or_payee: Optional[str] = None
    receipt_date_raw: Optional[str] = None
    receipt_date_gc: Optional[str] = None
    date_calendar: str = "unknown"
    currency: str = "ETB"
    subtotal: Optional[float] = None
    vat_rate: Optional[float] = None
    vat_amount: Optional[float] = None
    withholding_amount: Optional[float] = None
    total: Optional[float] = None
    document_type: str = "cash_receipt"
    direction: str = "purchase"
    line_items: List[ReceiptLineItemPayload] = []


# Record keys from build_receipt_record() that map straight onto Receipt columns.
# receipt_date_ec, line_items and warnings are deliberately absent: the first is
# derived on read, the other two are stored as JSON.
_RECEIPT_COLUMN_FIELDS = [
    "vendor_name", "vendor_name_local", "vendor_tin", "receipt_number",
    "fs_number", "payer_or_payee", "receipt_date_raw", "receipt_date_gc",
    "date_calendar", "currency", "subtotal", "vat_rate", "vat_amount",
    "withholding_amount", "total", "document_type", "confidence",
    "confidence_reason", "ocr_confidence", "direction", "raw_text",
]

_RECEIPT_EDITABLE_FIELDS = [
    "vendor_name", "vendor_name_local", "vendor_tin", "receipt_number",
    "fs_number", "payer_or_payee", "receipt_date_raw", "date_calendar",
    "currency", "subtotal", "vat_rate", "vat_amount", "withholding_amount",
    "total", "document_type", "direction",
]


def _parse_iso_date(value: Optional[str]) -> Optional[date]:
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def _load_json(value: Optional[str], fallback):
    if not value:
        return fallback
    try:
        return json.loads(value)
    except ValueError:
        return fallback


def _receipts_in_period(
    db: Session,
    business_id: int,
    date_from: Optional[str],
    date_to: Optional[str],
) -> List[Receipt]:
    query = db.query(Receipt).filter(Receipt.business_id == business_id)
    start, end = _parse_iso_date(date_from), _parse_iso_date(date_to)
    if start:
        query = query.filter(Receipt.receipt_date_gc >= start)
    if end:
        query = query.filter(Receipt.receipt_date_gc <= end)
    return query.order_by(Receipt.receipt_date_gc, Receipt.id).all()


def _serialize(receipt: Receipt) -> dict:
    return receipt_to_dict(
        receipt,
        _load_json(receipt.line_items_json, []),
        _load_json(receipt.warnings_json, []),
    )


def _workbook_inputs(
    db: Session,
    business_id: int,
    date_from: Optional[str],
    date_to: Optional[str],
):
    """Everything the filing pack is built from, gathered once.

    Both the .xlsx download and the on-screen ledger call this, so the two can
    never be looking at different rows for the same period.
    """
    business = db.query(Business).filter(Business.id == business_id).first()
    if not business:
        raise HTTPException(status_code=404, detail=f"No business with id {business_id}")

    start, end = _parse_iso_date(date_from), _parse_iso_date(date_to)
    receipts = [_serialize(r) for r in _receipts_in_period(db, business_id, date_from, date_to)]

    entry_query = db.query(LedgerEntry).filter(LedgerEntry.business_id == business_id)
    if start:
        entry_query = entry_query.filter(LedgerEntry.logged_at >= datetime.combine(start, datetime.min.time()))
    if end:
        entry_query = entry_query.filter(LedgerEntry.logged_at <= datetime.combine(end, datetime.max.time()))
    entries = [
        {
            "id": e.id,
            "receipt_id": e.receipt_id,
            "item_name": e.item_name,
            "quantity": e.quantity,
            "unit_price": e.unit_price,
            "line_total": e.line_total,
            "entry_type": e.entry_type,
            "logged_at": e.logged_at.isoformat() if e.logged_at else None,
        }
        for e in entry_query.order_by(LedgerEntry.logged_at, LedgerEntry.id).all()
    ]
    return business, receipts, entries, start, end


def _xlsx_response(stream, filename: str) -> StreamingResponse:
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/businesses")
def create_business(req: BusinessCreate, db: Session = Depends(get_db)):
    biz = Business(name=req.name, tax_category=req.tax_category)
    db.add(biz)
    db.commit()
    db.refresh(biz)
    return {"id": biz.id, "name": biz.name, "tax_category": biz.tax_category}


@app.get("/businesses")
def list_businesses(db: Session = Depends(get_db)):
    businesses = db.query(Business).order_by(Business.created_at.desc()).all()
    return [
        {"id": b.id, "name": b.name, "tax_category": b.tax_category}
        for b in businesses
    ]


@app.post("/parse")
def parse(req: ParseRequest):
    items = parse_entry(req.text)
    return {"items": items, "entry_type": infer_entry_type(req.text)}


@app.post("/upload-receipt")
async def upload_receipt(
    file: UploadFile = File(...),
    business_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
):
    """Save the receipt photo, read its fields with Gemini, and stage a draft.

    OCR failures come back as `ocr_error` rather than raising, so a client can
    still keep the photo as evidence and type the entry by hand.

    `business_id` is optional only so an older client can keep calling this
    endpoint. Without it there's nothing to attach a draft receipt to, so only
    the transcription is returned.
    """
    image_bytes = await file.read()

    ext = os.path.splitext(file.filename)[1] or ".jpg"
    unique_name = f"{uuid.uuid4().hex}{ext}"
    save_path = os.path.join("uploads", unique_name)

    with open(save_path, "wb") as buffer:
        buffer.write(image_bytes)

    receipt_path = f"/uploads/{unique_name}"
    response = {
        "receipt_path": receipt_path,
        "ocr_text": None,
        "ocr_error": None,
        "receipt_id": None,
        "fields": None,
        "warnings": [],
    }

    try:
        fields = await extract_receipt_fields(image_bytes)
    except GeminiOcrError as exc:
        response["ocr_error"] = str(exc)
        return response

    business = (
        db.query(Business).filter(Business.id == business_id).first()
        if business_id
        else None
    )
    record = build_receipt_record(fields, business_name=business.name if business else None)

    response["ocr_text"] = record["raw_text"]
    response["warnings"] = record["warnings"]

    if not business:
        response["fields"] = record
        return response

    receipt = Receipt(
        business_id=business.id,
        receipt_path=receipt_path,
        status="draft",
        line_items_json=json.dumps(record["line_items"]),
        warnings_json=json.dumps(record["warnings"]),
        **{k: record[k] for k in _RECEIPT_COLUMN_FIELDS},
    )
    db.add(receipt)
    db.commit()
    db.refresh(receipt)

    response["receipt_id"] = receipt.id
    response["fields"] = receipt_to_dict(receipt, record["line_items"], record["warnings"])
    return response


@app.post("/receipts/{receipt_id}/confirm")
def confirm_receipt(receipt_id: int, req: ReceiptConfirmRequest, db: Session = Depends(get_db)):
    """Accept the accountant's corrected receipt and post it to the ledger.

    Re-running validation on the submitted values matters: the review card lets
    someone edit any figure, so the numbers arriving here are not the ones that
    were already checked on upload. Confidence is re-derived for the same
    reason — but as unreviewed unless an accountant has actually been through
    it, because this endpoint is also what the client's send button calls, and
    a shopkeeper vouching for their own photo settles nothing.

    Ledger entries carry the NET line amounts. VAT stays on the receipt so it
    lands in the VAT register rather than inflating taxable turnover.
    """
    receipt = db.query(Receipt).filter(Receipt.id == receipt_id).first()
    if not receipt:
        raise HTTPException(status_code=404, detail=f"No receipt with id {receipt_id}")

    line_items = [item.model_dump() for item in req.line_items]
    receipt_date = _parse_iso_date(req.receipt_date_gc)
    submitted = {
        **req.model_dump(exclude={"line_items", "receipt_date_gc"}),
        "line_items": line_items,
        "receipt_date_gc": receipt_date,
    }
    warnings = validate_receipt(submitted)
    confidence, confidence_reason = score_confidence(
        submitted, reviewed=receipt.reviewed_at is not None
    )

    for field in _RECEIPT_EDITABLE_FIELDS:
        setattr(receipt, field, getattr(req, field))
    receipt.receipt_date_gc = receipt_date
    receipt.line_items_json = json.dumps(line_items)
    receipt.warnings_json = json.dumps(warnings)
    receipt.confidence = confidence
    receipt.confidence_reason = confidence_reason
    receipt.status = "confirmed"

    # Replace rather than append, so confirming twice can't double-post.
    db.query(LedgerEntry).filter(LedgerEntry.receipt_id == receipt.id).delete()

    entry_type = "sale" if req.direction == "sale" else "purchase"
    logged_at = (
        datetime.combine(receipt_date, datetime.min.time())
        if receipt_date
        else datetime.now(timezone.utc)
    )
    label = receipt.vendor_name or receipt.payer_or_payee or "Receipt"
    postable = line_items or [{
        "description": f"{label} {receipt.receipt_number or ''}".strip(),
        "quantity": 1.0,
        "unit_price": receipt.subtotal or 0.0,
        "line_total": receipt.subtotal or 0.0,
    }]

    for item in postable:
        db.add(LedgerEntry(
            business_id=receipt.business_id,
            receipt_id=receipt.id,
            raw_text=receipt.raw_text,
            item_name=item["description"],
            quantity=item["quantity"],
            unit_price=item["unit_price"],
            line_total=item["line_total"],
            entry_type=entry_type,
            receipt_path=receipt.receipt_path,
            logged_at=logged_at,
        ))

    db.commit()
    db.refresh(receipt)
    return {
        "receipt": receipt_to_dict(receipt, line_items, warnings),
        "entries_posted": len(postable),
    }


@app.post("/receipts/{receipt_id}/review")
def review_receipt(receipt_id: int, db: Session = Depends(get_db)):
    """The accountant says they have checked this one against the paper.

    This is the only thing that retires a low-confidence flag, and it is
    separate from confirming on purpose: confirming is what the shopkeeper's
    send button does, and their say-so about their own photo settles nothing.

    Re-scoring here only clears the doubts that were about the picture. A
    receipt whose figures genuinely do not add up stays low, because reading it
    does not make it reconcile — but it leaves the review queue either way,
    since the accountant has now seen it.
    """
    receipt = db.query(Receipt).filter(Receipt.id == receipt_id).first()
    if not receipt:
        raise HTTPException(status_code=404, detail=f"No receipt with id {receipt_id}")

    line_items = _load_json(receipt.line_items_json, [])
    warnings = _load_json(receipt.warnings_json, [])

    receipt.reviewed_at = datetime.now(timezone.utc)
    receipt.confidence, receipt.confidence_reason = score_confidence(
        receipt_to_dict(receipt, line_items, warnings), reviewed=True
    )
    db.commit()
    db.refresh(receipt)
    return receipt_to_dict(receipt, line_items, warnings)


@app.get("/receipts")
def list_receipts(
    business_id: int,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    db: Session = Depends(get_db),
):
    receipts = _receipts_in_period(db, business_id, date_from, date_to)
    return [_serialize(r) for r in receipts]


@app.get("/receipts/{receipt_id}/excel")
def receipt_excel(receipt_id: int, db: Session = Depends(get_db)):
    """One receipt as a downloadable sheet, available as soon as it is scanned."""
    receipt = db.query(Receipt).filter(Receipt.id == receipt_id).first()
    if not receipt:
        raise HTTPException(status_code=404, detail=f"No receipt with id {receipt_id}")

    business = db.query(Business).filter(Business.id == receipt.business_id).first()
    stream = build_receipt_workbook(_serialize(receipt), business.name if business else "")
    filename = safe_filename(
        "AbacusAudit",
        business.name if business else "receipt",
        receipt.receipt_number or f"receipt{receipt.id}",
    )
    return _xlsx_response(stream, f"{filename}.xlsx")


@app.get("/exports/periods")
def export_periods(business_id: int, db: Session = Depends(get_db)):
    """Selectable export periods in both calendars, covering this client's data.

    Built server-side on purpose. The Ethiopian conversion lives in exactly one
    place (ethiopian_calendar.py); reimplementing it in JavaScript just to draw
    a dropdown would be two versions of the same arithmetic to keep in step.
    """
    dates = [
        r.receipt_date_gc
        for r in db.query(Receipt).filter(Receipt.business_id == business_id).all()
        if r.receipt_date_gc
    ]
    today = date.today()
    first = min(dates) if dates else date(today.year, today.month, 1)
    last = max(dates) if dates else today

    gregorian = []
    cursor = date(first.year, first.month, 1)
    while cursor <= last:
        end = date(cursor.year + (cursor.month == 12), cursor.month % 12 + 1, 1) - timedelta(days=1)
        gregorian.append({
            "label": cursor.strftime("%B %Y"),
            "date_from": cursor.isoformat(),
            "date_to": end.isoformat(),
        })
        cursor = end + timedelta(days=1)

    ethiopian = []
    ec_year, ec_month, _ = gc_to_ec(first)
    end_year, end_month, _ = gc_to_ec(last)
    while (ec_year, ec_month) <= (end_year, end_month):
        start, end = ec_month_bounds(ec_year, ec_month)
        ethiopian.append({
            "label": f"{EC_MONTH_NAMES[ec_month - 1]} {ec_year}",
            "date_from": start.isoformat(),
            "date_to": end.isoformat(),
        })
        ec_month += 1
        if ec_month > 13:
            ec_month, ec_year = 1, ec_year + 1

    fiscal = []
    for efy in range(
        ethiopian_fiscal_year(gc_to_ec(first)),
        ethiopian_fiscal_year(gc_to_ec(last)) + 1,
    ):
        start, end = fiscal_year_bounds(efy)
        fiscal.append({
            "label": f"EFY {efy}  ({start.strftime('%d/%m/%Y')} – {end.strftime('%d/%m/%Y')})",
            "date_from": start.isoformat(),
            "date_to": end.isoformat(),
        })

    return {
        "gregorian_months": list(reversed(gregorian)),
        "ethiopian_months": list(reversed(ethiopian)),
        "fiscal_years": list(reversed(fiscal)),
        "receipt_count": len(dates),
    }


@app.get("/exports/workbook")
def export_workbook(
    business_id: int,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """The filing pack: VAT register, WHT register, journals and general ledger."""
    business, receipts, entries, start, end = _workbook_inputs(
        db, business_id, date_from, date_to
    )

    stream = build_period_workbook(business, receipts, entries, start, end)
    period = f"{start.isoformat()}_{end.isoformat()}" if start and end else "all"
    filename = safe_filename("AbacusAudit", business.name, period)
    return _xlsx_response(stream, f"{filename}.xlsx")


@app.post("/entries")
def save_entries(req: SaveEntriesRequest, db: Session = Depends(get_db)):
    biz = db.query(Business).filter(Business.id == req.business_id).first()
    if not biz:
        return {"error": f"No business with id {req.business_id}"}

    entry_type = req.entry_type or infer_entry_type(req.raw_text)

    saved = []
    for item in req.items:
        entry = LedgerEntry(
            business_id=req.business_id,
            raw_text=req.raw_text,
            item_name=item.name,
            quantity=item.qty,
            unit_price=item.price,
            line_total=item.qty * item.price,
            entry_type=entry_type,
            receipt_path=req.receipt_path,
        )
        db.add(entry)
        saved.append(entry)
    db.commit()
    for e in saved:
        db.refresh(e)
    return {"saved": len(saved), "entry_type": entry_type}


@app.get("/entries")
def list_entries(business_id: int, db: Session = Depends(get_db)):
    entries = (
        db.query(LedgerEntry)
        .filter(LedgerEntry.business_id == business_id)
        .order_by(LedgerEntry.logged_at.desc())
        .all()
    )
    return [
        {
            "id": e.id,
            "raw_text": e.raw_text,
            "item_name": e.item_name,
            "quantity": e.quantity,
            "unit_price": e.unit_price,
            "line_total": e.line_total,
            "entry_type": e.entry_type,
            "receipt_path": e.receipt_path,
            "logged_at": e.logged_at.isoformat(),
        }
        for e in entries
    ]


def _entries_of_type(db: Session, business_id: int, entry_type: str):
    return (
        db.query(LedgerEntry)
        .filter(
            LedgerEntry.business_id == business_id,
            LedgerEntry.entry_type == entry_type,
        )
        .all()
    )


def _by_day(entries) -> dict:
    """Money per calendar day, keyed by ISO date."""
    totals = defaultdict(float)
    for e in entries:
        totals[e.logged_at.date().isoformat()] += e.line_total
    return totals


def _daily_sales(db: Session, business_id: int) -> dict:
    """Sales grouped by the day they were logged, plus how much to trust them.

    Both the ledger summary and the tax estimate are built on this. The tax
    estimate annualises the daily average, so the same bucketing has to feed
    both — otherwise the turnover figure on one screen would justify a tax
    figure on another that was derived differently.
    """
    by_day = _by_day(_entries_of_type(db, business_id, "sale"))

    days = sorted(by_day.keys())
    totals = [by_day[d] for d in days]
    grand_total = sum(totals)
    average = grand_total / len(totals) if totals else 0
    variation = statistics.pstdev(totals) if len(totals) > 1 else 0

    if len(days) >= 14:
        confidence = "High"
    elif len(days) >= 5:
        confidence = "Moderate"
    else:
        confidence = "Low"

    return {
        "days_logged": len(days),
        "grand_total": grand_total,
        "average_per_day": round(average, 2),
        "variation": round(variation, 2),
        "confidence": confidence,
        "daily_breakdown": [{"date": d, "total": by_day[d]} for d in days],
    }


@app.get("/ledger/summary")
def ledger_summary(business_id: int, db: Session = Depends(get_db)):
    return _daily_sales(db, business_id)


@app.get("/ledger/activity")
def ledger_activity(business_id: int, limit: int = 12, db: Session = Depends(get_db)):
    """The things this client actually did, newest first.

    Not a daily total — an event feed. A photographed receipt is ONE event even
    when it posts four ledger lines, because the shopkeeper sent one photo. That
    is what an accountant opening the dashboard wants to see: did my client send
    anything today, and how did it arrive.
    """
    receipts = db.query(Receipt).filter(Receipt.business_id == business_id).all()
    entries = (
        db.query(LedgerEntry)
        .filter(LedgerEntry.business_id == business_id)
        .order_by(LedgerEntry.logged_at.desc())
        .limit(limit * 4)   # room to collapse receipt-backed lines before trimming
        .all()
    )

    feed = []
    for r in receipts:
        counterparty = (
            r.payer_or_payee or r.vendor_name
            if r.direction == "sale"
            else r.vendor_name or r.payer_or_payee
        )
        line_count = len(_load_json(r.line_items_json, []))
        detail_bits = [b for b in [
            counterparty,
            f"No. {r.receipt_number}" if r.receipt_number else None,
            f"{line_count} line items" if line_count > 1 else None,
        ] if b]
        feed.append({
            "id": f"receipt-{r.id}",
            "kind": "receipt",
            "receipt_id": r.id,
            "flow": "sale" if r.direction == "sale" else "purchase",
            "source": "Receipt photo",
            "title": "Receipt sent" if r.direction != "sale" else "Sales receipt sent",
            "detail": " · ".join(detail_bits) or "No supplier name on the receipt",
            "amount": r.total,
            "at": r.created_at.isoformat() if r.created_at else None,
            "receipt_path": r.receipt_path,
            "status": r.status,
            "confidence": r.confidence,
            "confidence_reason": r.confidence_reason,
            "warnings": len(_load_json(r.warnings_json, [])),
        })

    for e in entries:
        if e.receipt_id:
            continue    # already represented by its receipt above
        is_telebirr = (e.raw_text or "").startswith("Telebirr payment")
        feed.append({
            "id": f"entry-{e.id}",
            "kind": e.entry_type,
            "receipt_id": None,
            "flow": e.entry_type,
            "source": "Telebirr" if is_telebirr else "Typed or spoken",
            "title": e.item_name or "Entry",
            "detail": (e.raw_text or "")[:120],
            "amount": e.line_total,
            "at": e.logged_at.isoformat() if e.logged_at else None,
            "receipt_path": None,
            "status": "confirmed",
            "warnings": 0,
        })

    feed.sort(key=lambda item: item["at"] or "", reverse=True)
    return feed[:limit]


@app.get("/ledger/workbook")
def ledger_workbook(
    business_id: int,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """The filing pack as data, for the spreadsheet view on the Ledger tab.

    Same sheets, same rows, same totals as GET /exports/workbook — that one
    renders the model into Excel, this one hands it over as JSON. An accountant
    checking the screen against the downloaded file must never find a
    difference, which is why neither endpoint computes anything itself.
    """
    business, receipts, entries, start, end = _workbook_inputs(
        db, business_id, date_from, date_to
    )
    sheets = build_workbook_model(business, receipts, entries, start, end)
    return {
        "business": business.name,
        "date_from": start.isoformat() if start else None,
        "date_to": end.isoformat() if end else None,
        "sheets": [sheet_to_dict(s) for s in sheets],
    }


@app.get("/ledger/tax-summary")
def tax_summary(business_id: int, db: Session = Depends(get_db)):
    biz = db.query(Business).filter(Business.id == business_id).first()
    if not biz:
        return {"error": f"No business with id {business_id}"}

    daily = _daily_sales(db, business_id)
    if not daily["daily_breakdown"]:
        return {
            "business_name": biz.name,
            "tax_category": biz.tax_category,
            "error": "No recorded sales yet — log some entries first.",
        }

    # Annualise from the unrounded average — rounding first would move the
    # estimate, and the estimate is what the tax is charged on.
    average_daily = daily["grand_total"] / daily["days_logged"]
    annual_turnover_estimate = average_daily * 365

    if biz.tax_category == "A":
        result = calculate_category_a_vat(annual_turnover_estimate)
    else:
        result = calculate_category_b_tax(annual_turnover_estimate)

    result["business_name"] = biz.name
    result["days_logged"] = daily["days_logged"]
    result["average_daily_turnover"] = round(average_daily, 2)
    # The days behind the estimate travel with it. An annualised figure that
    # can't be traced back to the days it came from is not defensible at a
    # revenue office.
    result["grand_total"] = daily["grand_total"]
    result["variation"] = daily["variation"]
    result["confidence"] = daily["confidence"]
    result["daily_breakdown"] = daily["daily_breakdown"]
    return result

@app.get("/ledger/receivables")
def receivables_summary(business_id: int, db: Session = Depends(get_db)):
    """
    Compares total SALES against total PAYMENTS RECEIVED for one business.
    The gap between them is the outstanding receivable — money that's been
    sold/invoiced but not yet actually collected in cash.

    This is an AGGREGATE comparison, not per-transaction matching (matching
    individual sales to individual payments would need fuzzy date/amount
    matching, which is a bigger feature for later). This simpler version is
    still a real, honest number: "you've sold X, collected Y, Z is owed."

    The daily breakdown puts the two side by side day by day, which is where
    the aggregate stops being enough: one number can't show whether the gap
    opened up in a single bad week or has been widening all month.
    """
    biz = db.query(Business).filter(Business.id == business_id).first()
    if not biz:
        return {"error": f"No business with id {business_id}"}

    sales = _entries_of_type(db, business_id, "sale")
    payments = _entries_of_type(db, business_id, "payment_received")

    total_sales = sum(e.line_total for e in sales)
    total_payments = sum(e.line_total for e in payments)
    outstanding = total_sales - total_payments

    sold_by_day = _by_day(sales)
    received_by_day = _by_day(payments)

    # A day belongs on the timeline if either side saw money, so a collection
    # against an older sale still gets its own bar.
    days = sorted(set(sold_by_day) | set(received_by_day))

    return {
        "business_name": biz.name,
        "total_sales": round(total_sales, 2),
        "total_payments_received": round(total_payments, 2),
        "outstanding_receivable": round(outstanding, 2),
        "sales_count": len(sales),
        "payments_count": len(payments),
        "daily_breakdown": [
            {
                "date": d,
                "sold": round(sold_by_day.get(d, 0.0), 2),
                "received": round(received_by_day.get(d, 0.0), 2),
            }
            for d in days
        ],
    }


@app.post("/api/telebirr/webhook")
def telebirr_webhook(payload: TelebirrWebhookPayload, db: Session = Depends(get_db)):
    """
    Receives real-time payment notifications from Telebirr.
    Updates the accountant's ledger automatically.
    """
    if payload.status != "SUCCESS":
        return {"code": "1", "msg": "ignored, status not success"}

    biz = db.query(Business).filter(Business.id == payload.business_id).first()
    if not biz:
        return {"code": "1", "msg": f"unknown business id {payload.business_id}"}

    raw_text = f"Telebirr payment from {payload.sender_name} - Ref: {payload.transaction_id}"

    new_entry = LedgerEntry(
        business_id=payload.business_id,
        raw_text=raw_text,
        item_name="Telebirr Transfer",
        quantity=1,
        unit_price=payload.transaction_amount,
        line_total=payload.transaction_amount,
        entry_type="payment_received",
        logged_at=datetime.now(timezone.utc),
    )

    db.add(new_entry)
    db.commit()
    db.refresh(new_entry)

    return {"code": "0", "msg": "success", "saved_id": new_entry.id}
