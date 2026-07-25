"""
excel_export.py
---------------
Builds the spreadsheets an Ethiopian accountant actually hands to the Ministry
of Revenue, out of the receipts their client photographed.

Two products:
  build_receipt_workbook() - one sheet for one receipt, downloadable the moment
      it has been scanned, so a shopkeeper can file the paper and forget it.
  build_period_workbook()  - the monthly or fiscal-year pack: VAT register, WHT
      register, purchase and sales journals, and a general ledger.

The period pack computes nothing of its own. workbook_model.py works out every
figure, and this file only decides what it looks like in Excel. The Ledger tab
renders that same model in the browser, so the screen and the download cannot
disagree.

Dates appear in both calendars throughout. A Gregorian date is what the
software stores; an Ethiopian date is what the filing deadline is measured in.
"""

from __future__ import annotations

from datetime import date, datetime
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from tax_rules import CATEGORY_A_VAT_RATE
from workbook_model import (
    Sheet,
    build_workbook_model,
    ec_text as _ec_text,
    money as _money,
    parse_date as _parse_date,
)

# Abacus Audit brand, matching the --navy and --blue custom properties in
# frontend/src/index.css so an exported sheet looks like the app it came from.
NAVY = "1A2D4A"
BLUE = "2563EB"
BLUE_LIGHT = "EFF6FF"
GREY_TEXT = "6B7280"
AMBER_BG = "FFFBEB"

MONEY_FORMAT = "#,##0.00"
DATE_FORMAT = "DD/MM/YYYY"

_THIN = Side(style="thin", color="D1D5DB")
_BORDER = Border(left=_THIN, right=_THIN, top=_THIN, bottom=_THIN)


# --- small styling helpers -------------------------------------------------

def _title_block(ws, title: str, subtitle: str = "") -> int:
    ws["A1"] = title
    ws["A1"].font = Font(bold=True, size=14, color=NAVY)
    if subtitle:
        ws["A2"] = subtitle
        ws["A2"].font = Font(size=10, color=GREY_TEXT)
        return 4
    return 3


def _header_row(ws, row: int, headers: list[str]) -> None:
    fill = PatternFill("solid", fgColor=NAVY)
    for col, heading in enumerate(headers, start=1):
        cell = ws.cell(row=row, column=col, value=heading)
        cell.font = Font(bold=True, color="FFFFFF", size=10)
        cell.fill = fill
        cell.alignment = Alignment(vertical="center", wrap_text=True)
        cell.border = _BORDER


def _data_row(ws, row: int, values: list, money_cols: set[int] = frozenset()) -> None:
    for col, value in enumerate(values, start=1):
        cell = ws.cell(row=row, column=col, value=value)
        cell.border = _BORDER
        if isinstance(value, date):
            cell.number_format = DATE_FORMAT
        elif col in money_cols:
            cell.number_format = MONEY_FORMAT
        cell.font = Font(size=10)


def _totals_row(ws, row: int, values: list, money_cols: set[int] = frozenset()) -> None:
    fill = PatternFill("solid", fgColor=BLUE_LIGHT)
    for col, value in enumerate(values, start=1):
        cell = ws.cell(row=row, column=col, value=value)
        cell.font = Font(bold=True, size=10, color=NAVY)
        cell.fill = fill
        cell.border = _BORDER
        if col in money_cols:
            cell.number_format = MONEY_FORMAT


def _note(ws, row: int, text: str, span: int = 8) -> None:
    cell = ws.cell(row=row, column=1, value=text)
    cell.font = Font(size=9, italic=True, color=GREY_TEXT)
    cell.alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=span)
    ws.row_dimensions[row].height = 28


def _finish(ws, header_row: int, last_row: int, widths: list[int]) -> None:
    for index, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(index)].width = width
    ws.freeze_panes = ws.cell(row=header_row + 1, column=1)
    if last_row > header_row:
        ws.auto_filter.ref = (
            f"A{header_row}:{get_column_letter(len(widths))}{last_row}"
        )


# --- single receipt --------------------------------------------------------

def build_receipt_workbook(receipt: dict, business_name: str) -> BytesIO:
    """One sheet for one scanned receipt, ready to download immediately."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Receipt"

    receipt_date = _parse_date(receipt.get("receipt_date_gc"))
    row = _title_block(
        ws,
        "Receipt",
        f"{business_name} — captured with Abacus Audit",
    )

    header_pairs = [
        ("Supplier / issuer", receipt.get("vendor_name") or ""),
        ("Name (Amharic)", receipt.get("vendor_name_local") or ""),
        ("Supplier TIN", receipt.get("vendor_tin") or "— not captured —"),
        ("Receipt number", receipt.get("receipt_number") or ""),
        ("FS / machine number", receipt.get("fs_number") or ""),
        ("Received from / paid to", receipt.get("payer_or_payee") or ""),
        ("Date (Gregorian)", receipt_date or ""),
        ("Date (Ethiopian)", receipt.get("receipt_date_ec") or _ec_text(receipt_date)),
        ("As printed", receipt.get("receipt_date_raw") or ""),
        ("Treated as", "Sale (output VAT)" if receipt.get("direction") == "sale" else "Purchase (input VAT)"),
        ("Document type", (receipt.get("document_type") or "").replace("_", " ").title()),
        ("OCR confidence", (receipt.get("confidence") or "").title()),
    ]
    for label, value in header_pairs:
        ws.cell(row=row, column=1, value=label).font = Font(bold=True, size=10, color=NAVY)
        cell = ws.cell(row=row, column=2, value=value)
        cell.font = Font(size=10)
        if isinstance(value, date):
            cell.number_format = DATE_FORMAT
        row += 1

    row += 1
    items = receipt.get("line_items") or []
    headers = ["Description", "Quantity", "Unit price", "Line total"]
    header_row = row
    _header_row(ws, row, headers)
    row += 1

    money_cols = {3, 4}
    if items:
        for item in items:
            _data_row(ws, row, [
                item.get("description"),
                item.get("quantity"),
                _money(item.get("unit_price")),
                _money(item.get("line_total")),
            ], money_cols)
            row += 1
    else:
        _data_row(ws, row, ["No itemised lines on this receipt", "", "", ""], money_cols)
        row += 1

    currency = receipt.get("currency") or "ETB"
    vat_rate = receipt.get("vat_rate") or CATEGORY_A_VAT_RATE
    for label, value in [
        (f"Subtotal ({currency})", _money(receipt.get("subtotal"))),
        (f"VAT at {vat_rate * 100:.0f}%", _money(receipt.get("vat_amount"))),
        (f"Total ({currency})", _money(receipt.get("total"))),
    ]:
        _totals_row(ws, row, ["", "", label, value], {4})
        row += 1

    warnings = receipt.get("warnings") or []
    if warnings:
        row += 1
        cell = ws.cell(row=row, column=1, value="Review before filing")
        cell.font = Font(bold=True, size=10, color="B45309")
        row += 1
        for warning in warnings:
            cell = ws.cell(row=row, column=1, value=f"•  {warning}")
            cell.font = Font(size=9, color="92400E")
            cell.fill = PatternFill("solid", fgColor=AMBER_BG)
            cell.alignment = Alignment(wrap_text=True, vertical="top")
            ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=4)
            ws.row_dimensions[row].height = 26
            row += 1

    if receipt.get("raw_text"):
        row += 1
        ws.cell(row=row, column=1, value="Full transcription").font = Font(bold=True, size=10, color=NAVY)
        row += 1
        cell = ws.cell(row=row, column=1, value=receipt["raw_text"])
        cell.alignment = Alignment(wrap_text=True, vertical="top")
        cell.font = Font(size=9, name="Consolas")
        ws.merge_cells(start_row=row, start_column=1, end_row=row + 8, end_column=4)

    _finish(ws, header_row, header_row, [34, 14, 16, 16])
    return _save(wb)


# --- period workbook -------------------------------------------------------

def build_period_workbook(
    business,
    receipts: list[dict],
    entries: list[dict],
    period_start: date | None,
    period_end: date | None,
) -> BytesIO:
    """The filing pack: cover, VAT register, WHT register, journals, ledger."""
    wb = Workbook()
    wb.remove(wb.active)
    for sheet in build_workbook_model(business, receipts, entries, period_start, period_end):
        _render_sheet(wb, sheet)
    return _save(wb)


def _render_sheet(wb, sheet: Sheet) -> None:
    ws = wb.create_sheet(sheet.name)
    row = _title_block(ws, sheet.title, sheet.subtitle)
    if sheet.layout == "facts":
        _render_facts(ws, sheet, row)
    else:
        _render_table(ws, sheet, row)


def _render_facts(ws, sheet: Sheet, row: int) -> None:
    """The cover: label in column A, value in column B, then the caveats."""
    for entry in sheet.rows:
        label, value = entry.cells[0], entry.cells[1]
        if label:
            ws.cell(row=row, column=1, value=label).font = Font(bold=True, size=10, color=NAVY)
            cell = ws.cell(row=row, column=2, value=value)
            cell.font = Font(size=10)
            if isinstance(value, date):
                cell.number_format = DATE_FORMAT
            elif isinstance(value, float):
                cell.number_format = MONEY_FORMAT
        row += 1

    row += 1
    ws.cell(row=row, column=1, value=sheet.notes_heading).font = Font(
        bold=True, size=11, color=NAVY
    )
    row += 1
    for text in sheet.notes:
        _note(ws, row, text, span=6)
        row += 1

    ws.column_dimensions["A"].width = sheet.columns[0].width
    ws.column_dimensions["B"].width = sheet.columns[1].width
    for letter in "CDEF":
        ws.column_dimensions[letter].width = 14


def _render_table(ws, sheet: Sheet, row: int) -> None:
    header_row = row
    _header_row(ws, row, [c.label for c in sheet.columns])
    row += 1

    money_cols = sheet.money_columns
    for entry in sheet.rows:
        if entry.kind == "subtotal":
            _totals_row(ws, row, entry.cells, money_cols)
        else:
            _data_row(ws, row, entry.cells, money_cols)
        row += 1

    # The autofilter covers the body only, so sorting never drags a total
    # up into the middle of the transactions.
    last_data_row = max(row - 1, header_row)

    row += sheet.footer_gap
    for entry in sheet.footers:
        _totals_row(ws, row, entry.cells, money_cols)
        row += 1

    if sheet.notes:
        row += 1
        for text in sheet.notes:
            _note(ws, row, text, span=len(sheet.columns))
            row += 1

    _finish(ws, header_row, last_data_row, sheet.widths)


# --- plumbing --------------------------------------------------------------

def _save(wb: Workbook) -> BytesIO:
    stream = BytesIO()
    wb.save(stream)
    stream.seek(0)
    return stream


def safe_filename(*parts: str) -> str:
    """Build a download filename that Windows, macOS and Linux all accept."""
    cleaned = []
    for part in parts:
        if not part:
            continue
        keep = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in str(part))
        cleaned.append(keep.strip("_"))
    return "_".join(filter(None, cleaned)) or "export"
