"""
ethiopian_calendar.py
---------------------
Ethiopian (Amete Mihret) <-> Gregorian date conversion, plus the Hamle 1 to
Sene 30 fiscal year that Ethiopian tax filing actually runs on.

Written as plain arithmetic rather than pulling in a dependency: the conversion
is a fixed offset on the Julian Day Number and the third-party packages for it
are mostly unmaintained. Same principle as tax_rules.py — date maths that ends
up on a tax filing should be deterministic and readable, not delegated.

The Ethiopian year has 12 months of 30 days plus Pagume, a 13th month of 5 days
(6 in a leap year, which falls the year before a Gregorian leap year).
"""

from __future__ import annotations

import re
from datetime import date

# Julian Day Number of the Amete Mihret epoch (1 Meskerem 1 EC).
_JDN_EPOCH_AMETE_MIHRET = 1723856

# JDN of Gregorian 0001-01-01, which is date.toordinal() == 1.
_JDN_GREGORIAN_ORDINAL_OFFSET = 1721425

MONTH_NAMES = [
    "Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit", "Megabit",
    "Miazia", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume",
]

# The Ethiopian budget/tax year opens on Hamle 1 (month 11) and closes on
# Sene 30 (month 10) of the following Ethiopian year.
FISCAL_YEAR_START_MONTH = 11
FISCAL_YEAR_END_MONTH = 10


def ec_to_jdn(year: int, month: int, day: int) -> int:
    return (
        (_JDN_EPOCH_AMETE_MIHRET + 365)
        + 365 * (year - 1)
        + year // 4
        + 30 * month
        + day
        - 31
    )


def jdn_to_ec(jdn: int) -> tuple[int, int, int]:
    offset = jdn - _JDN_EPOCH_AMETE_MIHRET
    r = offset % 1461
    n = (r % 365) + 365 * (r // 1460)
    year = 4 * (offset // 1461) + r // 365 - r // 1460
    return year, n // 30 + 1, n % 30 + 1


def ec_to_gc(year: int, month: int, day: int) -> date:
    """Convert an Ethiopian date to a Gregorian ``date``."""
    return date.fromordinal(ec_to_jdn(year, month, day) - _JDN_GREGORIAN_ORDINAL_OFFSET)


def gc_to_ec(value: date) -> tuple[int, int, int]:
    """Convert a Gregorian ``date`` to an ``(year, month, day)`` Ethiopian tuple."""
    return jdn_to_ec(value.toordinal() + _JDN_GREGORIAN_ORDINAL_OFFSET)


def is_valid_ec(year: int, month: int, day: int) -> bool:
    if not 1 <= month <= 13 or day < 1 or year < 1:
        return False
    if month == 13:
        # Pagume runs to 6 days in the year preceding a Gregorian leap year.
        return day <= (6 if year % 4 == 3 else 5)
    return day <= 30


def format_ec(ec: tuple[int, int, int] | None) -> str:
    """Render an Ethiopian date for a spreadsheet cell, e.g. '05 Ginbot 2004'."""
    if not ec:
        return ""
    year, month, day = ec
    name = MONTH_NAMES[month - 1] if 1 <= month <= 13 else str(month)
    return f"{day:02d} {name} {year}"


def ethiopian_fiscal_year(ec: tuple[int, int, int]) -> int:
    """The Ethiopian fiscal year an EC date falls in, labelled by its opening year.

    EFY 2016 runs Hamle 1 2016 (8 July 2023) to Sene 30 2017 (7 July 2024).
    """
    year, month, _ = ec
    return year if month >= FISCAL_YEAR_START_MONTH else year - 1


def fiscal_year_bounds(efy: int) -> tuple[date, date]:
    """Gregorian first and last day of an Ethiopian fiscal year."""
    return ec_to_gc(efy, FISCAL_YEAR_START_MONTH, 1), ec_to_gc(efy + 1, FISCAL_YEAR_END_MONTH, 30)


def ec_month_bounds(year: int, month: int) -> tuple[date, date]:
    """Gregorian first and last day of one Ethiopian month."""
    last_day = 30
    if month == 13:
        last_day = 6 if year % 4 == 3 else 5
    return ec_to_gc(year, month, 1), ec_to_gc(year, month, last_day)


_MONTH_WORDS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}


def _split_date_string(raw: str) -> tuple[int, int, int] | None:
    """Pull three date components out of a printed date, day-first where ambiguous.

    Returns ``(year, month, day)``. Ethiopian receipts overwhelmingly print
    day-first, so ``05/09/2004`` is read as the 5th of month 9, not 9 May.
    """
    text = raw.strip().lower()

    word_match = re.search(r"([a-z]{3,})", text)
    month_from_word = None
    if word_match:
        month_from_word = _MONTH_WORDS.get(word_match.group(1)[:3])

    numbers = [int(n) for n in re.findall(r"\d+", text)]
    if month_from_word is not None and len(numbers) >= 2:
        day, year = numbers[0], numbers[-1]
        return year, month_from_word, day
    if len(numbers) < 3:
        return None

    a, b, c = numbers[0], numbers[1], numbers[2]

    # ISO-style yyyy-mm-dd.
    if a > 31:
        return a, b, c

    year = c
    # Whichever of the leading pair cannot be a month must be the day.
    if a > 13:
        return year, b, a
    if b > 13:
        return year, a, b
    return year, b, a


def resolve_receipt_date(
    raw: str | None,
    calendar_hint: str | None = None,
    today: date | None = None,
) -> dict:
    """Turn a printed date string into both calendars.

    The model's ``calendar_hint`` is only a starting point. Two deterministic
    rules override it: a 13th month can only be Pagume, and a date that lands in
    the future when read as Gregorian is far more likely to be Ethiopian.

    Returns ``{"date_gc", "date_ec", "calendar", "warning"}`` where ``date_gc``
    is a ``date`` and ``date_ec`` an ``(y, m, d)`` tuple, either of which may be
    ``None`` when the string could not be read at all.
    """
    empty = {"date_gc": None, "date_ec": None, "calendar": "unknown", "warning": None}
    if not raw or not raw.strip():
        return empty

    parts = _split_date_string(raw)
    if not parts:
        return {**empty, "warning": f"Could not read the date '{raw}'."}

    year, month, day = parts
    today = today or date.today()
    hint = (calendar_hint or "unknown").upper()
    warning = None

    plausible_gc = month <= 12 and _is_valid_gc(year, month, day)
    plausible_ec = is_valid_ec(year, month, day)

    if month == 13:
        calendar = "EC"
    elif plausible_gc and not plausible_ec:
        calendar = "GC"
    elif plausible_ec and not plausible_gc:
        calendar = "EC"
    elif hint in ("EC", "GC"):
        calendar = hint
    else:
        calendar = "GC" if plausible_gc else "EC"

    if calendar == "GC" and plausible_ec and date(year, month, day) > today:
        calendar = "EC"
        warning = (
            f"Date '{raw}' would be in the future as Gregorian, so it was read as "
            "Ethiopian."
        )

    if calendar == "EC":
        if not plausible_ec:
            return {**empty, "warning": f"'{raw}' is not a valid Ethiopian date."}
        ec = (year, month, day)
        return {
            "date_gc": ec_to_gc(*ec),
            "date_ec": ec,
            "calendar": "EC",
            "warning": warning,
        }

    if not plausible_gc:
        return {**empty, "warning": f"'{raw}' is not a valid Gregorian date."}
    gc = date(year, month, day)
    return {
        "date_gc": gc,
        "date_ec": gc_to_ec(gc),
        "calendar": "GC",
        "warning": warning,
    }


def _is_valid_gc(year: int, month: int, day: int) -> bool:
    try:
        date(year, month, day)
    except ValueError:
        return False
    return True
