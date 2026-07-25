"""
database.py
------------
This file does two jobs:
1. Defines the shape of our data (businesses, and their ledger entries)
2. Sets up the connection to a SQLite file (mastawesha.db), created
   automatically the first time the app runs.

Why SQLite for now: it's a single file, no separate database server to
run, which matters when you have limited hours and don't want to debug
a Postgres connection under time pressure.
"""

from sqlalchemy import (
    create_engine, inspect, text, Column, Integer, String, Float, Date,
    DateTime, Text, ForeignKey,
)
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
from datetime import datetime, timezone

DATABASE_URL = "sqlite:///./mastawesha.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


class Business(Base):
    """
    One row = one client business belonging to the accounting firm using
    this tool. This is the entity your B2B pitch depends on: an
    accounting firm logs in and sees a LIST of these, each with its own
    separate ledger — not one shared pile of entries.

    tax_category matters downstream: Category B businesses get a
    presumptive-turnover-style summary, Category A businesses get a
    VAT-style summary.
    """
    __tablename__ = "businesses"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)               # e.g. "Almaz's Shop"
    tax_category = Column(String, default="B")           # "A" or "B"
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    entries = relationship("LedgerEntry", back_populates="business")


class LedgerEntry(Base):
    """
    One row = one logged sale/purchase entry, already structured into
    a single item (name, qty, price). A single voice note like
    "sold teff for 4500 and onions for 300" becomes TWO LedgerEntry rows,
    both sharing the same raw_text and logged_at day.

    Every entry belongs to a Business — this is what lets one
    accounting-firm account manage many separate client ledgers.

    receipt_path: optional path to an uploaded receipt photo, e.g.
    "/uploads/abc123.jpg". Null if the entry was logged by voice/text only.
    """
    __tablename__ = "ledger_entries"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id"), nullable=False)
    raw_text = Column(String)
    item_name = Column(String)
    quantity = Column(Float, default=1.0)
    unit_price = Column(Float, default=0.0)
    line_total = Column(Float, default=0.0)
    entry_type = Column(String, default="sale")
    receipt_path = Column(String, nullable=True)
    receipt_id = Column(Integer, ForeignKey("receipts.id"), nullable=True)
    logged_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    business = relationship("Business", back_populates="entries")
    receipt = relationship("Receipt", back_populates="entries")


class Receipt(Base):
    """
    One row = one receipt photo that was scanned and read by OCR.

    This is deliberately separate from LedgerEntry. A ledger entry answers
    "what did this business earn or spend"; a receipt answers "what does the
    piece of paper in the shoebox actually say". Tax filing needs the second
    one — the Ministry of Revenue cares about the vendor's TIN, the receipt
    number, and the VAT line, none of which fit in a ledger row.

    Dates: only the Gregorian date is stored. The Ethiopian date is always
    derived from it with ethiopian_calendar.gc_to_ec(), so the two can never
    drift apart. date_calendar records which one was actually printed on the
    paper, and receipt_date_raw keeps the original string as the audit trail.

    direction is the single most consequential field here: a receipt the shop
    RECEIVED from a supplier is a purchase (input VAT, reclaimable), while a
    receipt the shop ISSUED is a sale (output VAT, payable). Getting it
    backwards inverts the net VAT figure on the monthly declaration.
    """
    __tablename__ = "receipts"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id"), nullable=False)
    receipt_path = Column(String, nullable=True)

    vendor_name = Column(String, nullable=True)
    vendor_name_local = Column(String, nullable=True)
    vendor_tin = Column(String, nullable=True)
    receipt_number = Column(String, nullable=True)
    fs_number = Column(String, nullable=True)
    payer_or_payee = Column(String, nullable=True)

    receipt_date_raw = Column(String, nullable=True)
    receipt_date_gc = Column(Date, nullable=True)
    date_calendar = Column(String, default="unknown")

    currency = Column(String, default="ETB")
    subtotal = Column(Float, nullable=True)
    vat_rate = Column(Float, nullable=True)
    vat_amount = Column(Float, nullable=True)
    withholding_amount = Column(Float, nullable=True)
    total = Column(Float, nullable=True)

    document_type = Column(String, default="cash_receipt")
    direction = Column(String, default="purchase")     # "purchase" or "sale"

    # "confirmed" only means the client pressed send. It is not a review, so it
    # is deliberately not what clears a low-confidence flag.
    status = Column(String, default="draft")           # "draft" or "confirmed"
    # Set when the accountant has actually looked at the paper.
    reviewed_at = Column(DateTime, nullable=True)

    # How legible the photo was, straight from the model, never edited.
    ocr_confidence = Column(String, default="low")
    # How far the extraction can be trusted, derived in Python from the two
    # above plus whether the figures reconcile. See score_confidence().
    confidence = Column(String, default="low")
    confidence_reason = Column(String, nullable=True)

    line_items_json = Column(Text, nullable=True)
    warnings_json = Column(Text, nullable=True)
    raw_text = Column(Text, nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    business = relationship("Business")
    entries = relationship("LedgerEntry", back_populates="receipt")


_ADDED_COLUMNS = {
    "ledger_entries": {"receipt_id": "INTEGER"},
    "receipts": {
        "ocr_confidence": "VARCHAR",
        "confidence_reason": "VARCHAR",
        "reviewed_at": "DATETIME",
    },
}


def _backfill_receipt_confidence():
    """Relabel receipts scanned before confidence was derived rather than read.

    The old column held the model's own three-level opinion of the photo. That
    opinion moves to ocr_confidence, and the label is re-derived the same way
    score_confidence() would for a receipt nobody has reviewed — which is every
    one of them, since reviewed_at starts empty.
    """
    with engine.begin() as conn:
        conn.execute(text(
            "UPDATE receipts SET ocr_confidence = "
            "CASE WHEN confidence = 'high' THEN 'high' ELSE 'low' END"
        ))
        conn.execute(text(
            "UPDATE receipts SET confidence = CASE WHEN "
            "ocr_confidence = 'high' AND "
            "COALESCE(document_type, '') != 'handwritten' AND "
            "(warnings_json IS NULL OR warnings_json IN ('[]', 'null', '')) "
            "THEN 'high' ELSE 'low' END"
        ))


def _add_missing_columns():
    """Bring an existing mastawesha.db up to date without dropping its data.

    There's no migration tool in this project, and the demo databases already
    have seeded entries worth keeping. SQLite supports adding a nullable column
    in place, so this closes the one gap create_all() can't: new columns on a
    table that already exists.
    """
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    added: set[tuple[str, str]] = set()

    for table, columns in _ADDED_COLUMNS.items():
        if table not in tables:
            continue
        existing = {col["name"] for col in inspector.get_columns(table)}
        for name, sql_type in columns.items():
            if name in existing:
                continue
            with engine.begin() as conn:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {sql_type}"))
            added.add((table, name))

    # Only on the upgrade itself. Running it every startup would flatten the
    # labels that confirm_receipt has since re-derived.
    if ("receipts", "ocr_confidence") in added:
        _backfill_receipt_confidence()


def init_db():
    """Creates mastawesha.db and its tables if they don't already exist.
    Safe to call every time the app starts."""
    _add_missing_columns()
    Base.metadata.create_all(bind=engine)


def get_db():
    """FastAPI calls this once per request to get a database session,
    and closes it automatically when the request is done."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
