"""
workbook_model.py
-----------------
The filing pack as data, before anything decides how to draw it.

Two things render this model: excel_export.py writes it into an .xlsx for the
Ministry of Revenue, and GET /ledger/workbook serves it as JSON so the Ledger
tab can show the same spreadsheet in the browser. Neither of them computes a
figure of their own. That is the whole point of this module — an accountant
comparing the screen against the downloaded file must never find a difference,
and the only way to guarantee that is to have one place where the numbers are
worked out.

Nothing here came out of a language model's arithmetic. The model only ever
transcribed characters off a photograph; every total below is Python.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime

from ethiopian_calendar import ethiopian_fiscal_year, format_ec, gc_to_ec
from tax_rules import WHT_DISCLAIMER, WHT_SERVICES_THRESHOLD, calculate_withholding

# Chart of accounts. Small on purpose: these are the only accounts a receipt or
# a logged sale can touch, and naming them consistently is what lets the
# general ledger balance.
ACC_CASH = "1000 Cash / Bank"
ACC_RECEIVABLE = "1200 Accounts Receivable"
ACC_VAT_INPUT = "1300 VAT Receivable (input)"
ACC_PURCHASES = "1400 Purchases / Inventory"
ACC_VAT_OUTPUT = "2100 VAT Payable (output)"
ACC_SALES = "4000 Sales Revenue"


# --- the model ------------------------------------------------------------

@dataclass
class Column:
    label: str
    type: str = "text"      # text | money | date | int
    width: int = 14


@dataclass
class Row:
    cells: list
    kind: str = "data"      # data | subtotal — subtotals get the bold blue band
    flag: bool = False      # tint the row: something on it needs checking


@dataclass
class Sheet:
    name: str
    title: str
    subtitle: str = ""
    layout: str = "table"           # table | facts
    columns: list[Column] = field(default_factory=list)
    rows: list[Row] = field(default_factory=list)
    footers: list[Row] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    notes_heading: str = ""
    # A blank spreadsheet row between the body and the footer. The general
    # ledger wants one because its body already ends in a subtotal; the
    # registers do not, because their footer is the first bold row.
    footer_gap: int = 0

    @property
    def money_columns(self) -> set[int]:
        """1-based column indices that should carry a currency format."""
        return {i for i, c in enumerate(self.columns, start=1) if c.type == "money"}

    @property
    def widths(self) -> list[int]:
        return [c.width for c in self.columns]


def _cell_json(value):
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return value


def sheet_to_dict(sheet: Sheet) -> dict:
    return {
        "name": sheet.name,
        "title": sheet.title,
        "subtitle": sheet.subtitle,
        "layout": sheet.layout,
        "columns": [
            {"label": c.label, "type": c.type, "width": c.width} for c in sheet.columns
        ],
        "rows": [
            {"cells": [_cell_json(v) for v in r.cells], "kind": r.kind, "flag": r.flag}
            for r in sheet.rows
        ],
        "footers": [
            {"cells": [_cell_json(v) for v in r.cells], "kind": "total", "flag": r.flag}
            for r in sheet.footers
        ],
        "notes": list(sheet.notes),
        "notes_heading": sheet.notes_heading,
    }


# --- shared value helpers --------------------------------------------------

def parse_date(value) -> date | None:
    if value is None or isinstance(value, date):
        return value.date() if isinstance(value, datetime) else value
    try:
        return datetime.fromisoformat(str(value)[:19]).date()
    except ValueError:
        return None


def money(value) -> float:
    return round(float(value or 0.0), 2)


def ec_text(value: date | None) -> str:
    return format_ec(gc_to_ec(value)) if value else ""


def counterparty(receipt: dict) -> str:
    """The other party to the transaction.

    On a purchase that's the supplier who issued the receipt. On a sale the
    issuer IS the client, so the counterparty is whoever the receipt was made
    out to — otherwise the sales journal lists the business as its own customer.
    """
    vendor = receipt.get("vendor_name") or ""
    other = receipt.get("payer_or_payee") or ""
    if receipt.get("direction") == "sale":
        return other or vendor
    return vendor or other


def is_service(description: str | None) -> bool:
    """Rough goods-vs-services split, only used to pick the WHT threshold.

    Wrong sometimes, which is why the WHT sheet carries both the threshold and
    the reason on every row for the accountant to overrule.
    """
    if not description:
        return False
    words = description.lower()
    service_words = (
        "service", "consult", "transport", "rent", "repair", "maintenance",
        "labour", "labor", "fee", "commission", "audit", "training", "install",
    )
    return any(word in words for word in service_words)


# --- the pack --------------------------------------------------------------

def build_workbook_model(
    business,
    receipts: list[dict],
    entries: list[dict],
    period_start: date | None,
    period_end: date | None,
) -> list[Sheet]:
    """The six sheets, in the order they appear as tabs."""
    purchases = [r for r in receipts if r.get("direction") != "sale"]
    sales = [r for r in receipts if r.get("direction") == "sale"]

    vat_sheet, vat_totals = _vat_register(receipts)
    wht_sheet, wht_total = _wht_register(purchases)

    return [
        _cover(business, receipts, period_start, period_end, vat_totals, wht_total),
        vat_sheet,
        wht_sheet,
        _journal("Purchase Journal", purchases, "Supplier"),
        _journal("Sales Journal", sales, "Customer"),
        _general_ledger(receipts, entries),
    ]


def _cover(business, receipts, period_start, period_end, vat_totals, wht_total) -> Sheet:
    period_label = "All recorded receipts"
    fiscal_label = ""
    straddles = False
    if period_start and period_end:
        period_label = (
            f"{period_start.strftime('%d/%m/%Y')} to {period_end.strftime('%d/%m/%Y')}  "
            f"({ec_text(period_start)} to {ec_text(period_end)})"
        )
        opening = ethiopian_fiscal_year(gc_to_ec(period_start))
        closing = ethiopian_fiscal_year(gc_to_ec(period_end))
        straddles = opening != closing
        fiscal_label = (
            f"EFY {opening} and EFY {closing} — this period crosses the year end"
            if straddles
            else f"EFY {opening}"
        )

    net = vat_totals["net"]
    net_label = "Net VAT payable" if net >= 0 else "Net VAT credit carried forward"

    today = date.today()
    facts = [
        ("Client", business.name),
        ("Tax category", f"Category {business.tax_category}"),
        ("Period", period_label),
        ("Ethiopian fiscal year", fiscal_label),
        ("Receipts in pack", len(receipts)),
        ("Prepared (Gregorian)", today),
        ("Prepared (Ethiopian)", ec_text(today)),
        ("", ""),
        ("Output VAT (on sales)", money(vat_totals["output"])),
        ("Input VAT (on purchases)", money(vat_totals["input"])),
        (net_label, money(abs(net))),
        ("Withholding to remit", money(wht_total)),
    ]

    notes = [
        "Every figure here was read off a photograph by OCR and then recomputed in code. "
        "The arithmetic is reliable; the transcription is not. Check any row flagged on the "
        "VAT Register against the paper receipt.",
        "The net VAT figure is output VAT less input VAT for the receipts in this pack only. "
        "It excludes any credit carried forward from a previous period.",
        WHT_DISCLAIMER,
        "The Ethiopian fiscal year runs Hamle 1 to Sene 30 (roughly 8 July to 7 July).",
        "Not a substitute for professional judgement. Review before submitting to the "
        "Ministry of Revenue.",
    ]
    if straddles:
        notes.insert(1,
            "This period spans two Ethiopian fiscal years. Split it at Sene 30 before "
            "preparing an annual return.")

    return Sheet(
        name="Cover",
        title="Abacus Audit — filing pack",
        subtitle=business.name,
        layout="facts",
        columns=[Column("Item", "text", 26), Column("Detail", "text", 52)],
        rows=[Row([label, value]) for label, value in facts],
        notes=notes,
        notes_heading="Before you file",
    )


def _vat_register(receipts) -> tuple[Sheet, dict]:
    columns = [
        Column("Date (GC)", "date", 12),
        Column("Date (EC)", "text", 16),
        Column("Direction", "text", 11),
        Column("Supplier / customer", "text", 30),
        Column("TIN", "text", 14),
        Column("Receipt no.", "text", 12),
        Column("FS no.", "text", 12),
        Column("Taxable base", "money", 14),
        Column("VAT rate", "text", 9),
        Column("VAT amount", "money", 14),
        Column("Gross", "money", 14),
        Column("Flags", "text", 34),
    ]

    rows: list[Row] = []
    output_vat = input_vat = 0.0
    base_out = base_in = 0.0

    for receipt in receipts:
        receipt_date = parse_date(receipt.get("receipt_date_gc"))
        is_sale = receipt.get("direction") == "sale"
        base = money(receipt.get("subtotal"))
        vat = money(receipt.get("vat_amount"))
        rate = receipt.get("vat_rate")

        if is_sale:
            output_vat += vat
            base_out += base
        else:
            input_vat += vat
            base_in += base

        flags = []
        if receipt.get("confidence") == "low":
            flags.append("low confidence — verify against paper")
        if vat and not receipt.get("vendor_tin"):
            flags.append("no TIN — input VAT not claimable")
        if receipt.get("warnings"):
            flags.append(f"{len(receipt['warnings'])} warning(s)")
        if receipt.get("status") != "confirmed":
            flags.append("draft")

        rows.append(Row([
            receipt_date,
            receipt.get("receipt_date_ec") or ec_text(receipt_date),
            "Sale" if is_sale else "Purchase",
            counterparty(receipt),
            receipt.get("vendor_tin") or "",
            receipt.get("receipt_number") or "",
            receipt.get("fs_number") or "",
            base,
            f"{rate * 100:.0f}%" if rate else "",
            vat,
            money(receipt.get("total")),
            "; ".join(flags),
        ], flag=bool(flags)))

    net = round(output_vat - input_vat, 2)
    footers = [
        Row(["", "", "Output VAT", "Sales in period", "", "", "",
             money(base_out), "", money(output_vat), "", ""]),
        Row(["", "", "Input VAT", "Purchases in period", "", "", "",
             money(base_in), "", money(input_vat), "", ""]),
        Row(["", "", "NET VAT",
             "Payable to MoR" if net >= 0 else "Credit carried forward",
             "", "", "", "", "", abs(net), "", ""]),
    ]

    sheet = Sheet(
        name="VAT Register",
        title="VAT register",
        subtitle="Output VAT less input VAT gives the net position for the monthly declaration.",
        columns=columns,
        rows=rows,
        footers=footers,
        notes=[
            "Input VAT is only reclaimable against a valid VAT invoice showing the supplier's "
            "TIN. Rows flagged 'no TIN' are excluded from the claim in practice even though "
            "they are totalled above."
        ],
    )
    return sheet, {"output": output_vat, "input": input_vat, "net": net}


def _wht_register(purchases) -> tuple[Sheet, float]:
    columns = [
        Column("Date (GC)", "date", 12),
        Column("Date (EC)", "text", 16),
        Column("Supplier", "text", 28),
        Column("TIN", "text", 14),
        Column("Receipt no.", "text", 12),
        Column("Taxable base", "money", 14),
        Column("Goods/Service", "text", 13),
        Column("Threshold", "money", 12),
        Column("Rate", "text", 8),
        Column("WHT amount", "money", 13),
        Column("Net to supplier", "money", 15),
        Column("Basis", "text", 38),
    ]

    rows: list[Row] = []
    total_wht = 0.0

    for receipt in purchases:
        base = money(receipt.get("subtotal"))
        if not base:
            continue

        items = receipt.get("line_items") or []
        service = any(is_service(i.get("description")) for i in items) or is_service(
            receipt.get("vendor_name")
        )
        has_tin = bool(receipt.get("vendor_tin"))
        result = calculate_withholding(base, has_tin=has_tin, is_service=service)
        if not result["applies"]:
            continue

        total_wht += result["amount"]
        receipt_date = parse_date(receipt.get("receipt_date_gc"))
        rows.append(Row([
            receipt_date,
            receipt.get("receipt_date_ec") or ec_text(receipt_date),
            receipt.get("vendor_name") or "",
            receipt.get("vendor_tin") or "— none —",
            receipt.get("receipt_number") or "",
            base,
            "Service" if service else "Goods",
            float(result["threshold"]),
            f"{result['rate'] * 100:.0f}%",
            result["amount"],
            round(money(receipt.get("total")) - result["amount"], 2),
            result["reason"],
        ], flag=not has_tin))

    if not rows:
        rows.append(Row([
            "", "", "No purchase crossed the withholding threshold in this period.",
            "", "", 0.0, "", "", "", 0.0, "", "",
        ]))

    sheet = Sheet(
        name="WHT Register",
        title="Withholding tax register",
        subtitle="Purchases that cross the withholding threshold. Indicative — see the note below.",
        columns=columns,
        rows=rows,
        footers=[Row(["", "", "TOTAL TO REMIT", "", "", "", "", "", "",
                      round(total_wht, 2), "", ""])],
        notes=[
            WHT_DISCLAIMER,
            "Goods versus services is inferred from the wording of the line items, using the "
            f"ETB {WHT_SERVICES_THRESHOLD:,.0f} services threshold where any line reads like a "
            "service. Re-classify any row where that guess is wrong.",
        ],
    )
    return sheet, total_wht


def _journal(title: str, receipts, counterparty_label: str) -> Sheet:
    columns = [
        Column("Date (GC)", "date", 12),
        Column("Date (EC)", "text", 16),
        Column(counterparty_label, "text", 28),
        Column("TIN", "text", 14),
        Column("Receipt no.", "text", 12),
        Column("Description", "text", 34),
        Column("Qty", "int", 8),
        Column("Unit price", "money", 14),
        Column("Line total", "money", 14),
        Column("Status", "text", 11),
    ]

    rows: list[Row] = []
    total = 0.0

    for receipt in receipts:
        receipt_date = parse_date(receipt.get("receipt_date_gc"))
        other_party = counterparty(receipt)
        items = receipt.get("line_items") or [{
            "description": "Receipt total (no itemised lines)",
            "quantity": 1,
            "unit_price": receipt.get("subtotal"),
            "line_total": receipt.get("subtotal"),
        }]
        for item in items:
            line_total = money(item.get("line_total"))
            total += line_total
            rows.append(Row([
                receipt_date,
                receipt.get("receipt_date_ec") or ec_text(receipt_date),
                other_party,
                receipt.get("vendor_tin") or "",
                receipt.get("receipt_number") or "",
                item.get("description"),
                item.get("quantity"),
                money(item.get("unit_price")),
                line_total,
                (receipt.get("status") or "draft").title(),
            ], flag=receipt.get("status") != "confirmed"))

    return Sheet(
        name=title,
        title=title,
        subtitle="Line-by-line detail, cross-referenced to the receipt it came from.",
        columns=columns,
        rows=rows,
        footers=[Row(["", "", "TOTAL (net of VAT)", "", "", "", "", "",
                      round(total, 2), ""])],
    )


def _general_ledger(receipts, entries) -> Sheet:
    """Double-entry view of everything in the period, grouped by account.

    Receipts post through their VAT accounts. Entries logged by voice or typing
    have no VAT breakdown to post, so they go straight to cash and revenue —
    which is exactly why photographing the receipt is worth the trouble.
    """
    postings: list[dict] = []

    def post(when, account, description, reference, debit=0.0, credit=0.0):
        postings.append({
            "date": when,
            "account": account,
            "description": description,
            "reference": reference,
            "debit": round(debit, 2),
            "credit": round(credit, 2),
        })

    receipt_ids = set()
    for receipt in receipts:
        receipt_ids.add(receipt.get("id"))
        when = parse_date(receipt.get("receipt_date_gc"))
        net = money(receipt.get("subtotal"))
        vat = money(receipt.get("vat_amount"))
        gross = money(receipt.get("total")) or round(net + vat, 2)
        who = counterparty(receipt) or "Receipt"
        ref = receipt.get("receipt_number") or f"R{receipt.get('id')}"

        if receipt.get("direction") == "sale":
            post(when, ACC_CASH, f"Sale to {who}", ref, debit=gross)
            post(when, ACC_SALES, f"Sale to {who}", ref, credit=net)
            if vat:
                post(when, ACC_VAT_OUTPUT, f"Output VAT — {who}", ref, credit=vat)
        else:
            post(when, ACC_PURCHASES, f"Purchase from {who}", ref, debit=net)
            if vat:
                post(when, ACC_VAT_INPUT, f"Input VAT — {who}", ref, debit=vat)
            post(when, ACC_CASH, f"Purchase from {who}", ref, credit=gross)

    for entry in entries:
        # Receipt-backed entries were already posted above with their VAT split.
        if entry.get("receipt_id") in receipt_ids:
            continue
        when = parse_date(entry.get("logged_at"))
        amount = money(entry.get("line_total"))
        name = entry.get("item_name") or "Entry"
        ref = f"L{entry.get('id')}"
        kind = entry.get("entry_type")

        if kind == "sale":
            post(when, ACC_RECEIVABLE, f"Sale — {name}", ref, debit=amount)
            post(when, ACC_SALES, f"Sale — {name}", ref, credit=amount)
        elif kind == "payment_received":
            post(when, ACC_CASH, f"Payment received — {name}", ref, debit=amount)
            post(when, ACC_RECEIVABLE, f"Payment received — {name}", ref, credit=amount)
        elif kind == "purchase":
            post(when, ACC_PURCHASES, f"Purchase — {name}", ref, debit=amount)
            post(when, ACC_CASH, f"Purchase — {name}", ref, credit=amount)

    columns = [
        Column("Account", "text", 26),
        Column("Date (GC)", "date", 12),
        Column("Date (EC)", "text", 16),
        Column("Description", "text", 38),
        Column("Reference", "text", 12),
        Column("Debit", "money", 14),
        Column("Credit", "money", 14),
        Column("Balance", "money", 15),
    ]

    rows: list[Row] = []
    total_debit = total_credit = 0.0

    for account in sorted({p["account"] for p in postings}):
        account_rows = sorted(
            (p for p in postings if p["account"] == account),
            key=lambda p: (p["date"] or date.min, p["reference"]),
        )
        balance = 0.0
        for posting in account_rows:
            balance += posting["debit"] - posting["credit"]
            total_debit += posting["debit"]
            total_credit += posting["credit"]
            rows.append(Row([
                account,
                posting["date"],
                ec_text(posting["date"]),
                posting["description"],
                posting["reference"],
                posting["debit"] or None,
                posting["credit"] or None,
                round(balance, 2),
            ]))

        # Subtotals sit inside the body so each account closes before the next
        # one opens, exactly as they do on a hand-kept ledger card.
        rows.append(Row([
            account, "", "", f"Closing balance — {account}", "", "", "",
            round(balance, 2),
        ], kind="subtotal"))

    return Sheet(
        name="General Ledger",
        title="General ledger",
        subtitle="Every account, with a running balance. Total debits must equal total credits.",
        columns=columns,
        rows=rows,
        footers=[Row(["TOTALS", "", "", "Debits must equal credits", "",
                      round(total_debit, 2), round(total_credit, 2),
                      round(total_debit - total_credit, 2)])],
        footer_gap=1,
    )
