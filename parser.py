"""
parser.py
---------
Turns a raw transcript like:
    "sold three sacks of teff for 4500 birr, and onions for 300"
into structured line items:
    [{"name": "sacks of teff", "qty": 3, "price": 4500}, {"name": "onions", "qty": 1, "price": 300}]

This version understands both digit numbers ("3") and spelled-out English
number words ("three", "twenty", "a hundred") — a real improvement over
pure regex, though still far short of a real LLM. It won't handle Amharic
speech, heavy code-switching, or genuinely ambiguous phrasing.

HACKATHON TODO: once Addis AI credits are live, replace parse_entry()
below with a real API call that returns the same JSON shape. Keeping this
function isolated here means that swap is a single-file change.
"""

import re
from typing import List, Dict

WORD_TO_NUM = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14,
    "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18,
    "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40,
    "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90,
    "a": 1, "an": 1,
}
MULTIPLIERS = {"hundred": 100, "thousand": 1000}

# The shopkeeper has one text box, not a Sale/Payment toggle, so the wording
# has to decide which of the two it was. Sale words win outright: "sold teff
# and received 500 birr" is a sale that happens to mention the cash.
SALE_HINTS = re.compile(r"\b(sold|sell|selling|sale|sales)\b", re.IGNORECASE)

# Deliberately narrow. A false "payment received" hides real turnover from the
# tax estimate, so anything ambiguous ("transferred", a bare "paid") is left
# alone and files as a sale.
PAYMENT_HINTS = re.compile(
    r"""
      \b(received|recieved|receive)\b [^.]* \b(birr|etb)\b
    | \bpaid \s+ (me|us)\b
    | \bsent \s+ (me|us)\b
    | \bpayment \s+ from\b
    | \btelebirr\b
    | \bcbe \s? birr\b
    """,
    re.IGNORECASE | re.VERBOSE,
)


def infer_entry_type(text: str) -> str:
    """Classifies raw text as 'sale' or 'payment_received'.

    Receivables only works if money coming in against an old sale is kept
    apart from a new sale — counting a payment twice would inflate both
    turnover and the tax category estimate. The accountant sees the label
    on every row of the activity feed, so a wrong guess is visible rather
    than silent.
    """
    if SALE_HINTS.search(text or ""):
        return "sale"
    return "payment_received" if PAYMENT_HINTS.search(text or "") else "sale"


def words_to_number(text: str):
    """Converts a run of number words (e.g. 'twenty five hundred') into a
    single number. Returns None if no number words are found."""
    tokens = re.findall(r"[a-z]+", text.lower())
    total = 0
    current = 0
    found_any = False

    for tok in tokens:
        if tok in WORD_TO_NUM:
            current += WORD_TO_NUM[tok]
            found_any = True
        elif tok in MULTIPLIERS:
            current = (current or 1) * MULTIPLIERS[tok]
            found_any = True

    total = current
    return total if found_any else None


def extract_number(segment: str):
    """Finds a number in a text segment, checking digits first (most
    reliable), then falling back to spelled-out word numbers."""
    digit_match = re.search(r"\d+(?:\.\d+)?", segment)
    if digit_match:
        return float(digit_match.group())

    word_num = words_to_number(segment)
    if word_num is not None and word_num > 0:
        return float(word_num)

    return None


def parse_entry(text: str) -> List[Dict]:
    items = []
    segments = re.split(r",| and ", text, flags=re.IGNORECASE)

    for seg in segments:
        seg = seg.strip()
        if not seg:
            continue

        # Split segment into "quantity part" (before common connector words
        # like 'of'/'for') vs the rest, so word-number qty doesn't get
        # confused with a word-number price later in the same segment.
        parts = re.split(r"\bfor\b", seg, maxsplit=1, flags=re.IGNORECASE)
        qty_and_name_part = parts[0]
        price_part = parts[1] if len(parts) > 1 else None

        if price_part is not None:
            # "for" was found: standard "qty ... for price" pattern
            # (e.g. "three sacks of teff for 4500")
            qty = extract_number(qty_and_name_part)
            price = extract_number(price_part)
        else:
            # No "for" found: this is a plain amount statement, not a
            # qty/price pair (e.g. "received 4000 birr from Almaz").
            # Treat any single number found as the PRICE, default qty to 1 —
            # this is the fix for payment-received entries getting dropped.
            all_numbers = re.findall(r"\d+(?:\.\d+)?", seg)
            if all_numbers:
                nums = [float(n) for n in all_numbers]
                if len(nums) >= 2:
                    qty, price = nums[0], nums[-1]
                else:
                    qty, price = 1.0, nums[0]
            else:
                word_num = words_to_number(seg)
                qty, price = (1.0, float(word_num)) if word_num else (None, None)

        if price is None:
            continue  # no usable price found, skip this fragment entirely

        if qty is None:
            qty = 1.0

        # Build the item name by stripping out number words/digits and
        # filler words from the qty+name portion of the segment.
        name = qty_and_name_part
        name = re.sub(r"\d+(?:\.\d+)?", "", name)
        for word in list(WORD_TO_NUM.keys()) + list(MULTIPLIERS.keys()):
            name = re.sub(rf"\b{word}\b", "", name, flags=re.IGNORECASE)
        name = re.sub(
            r"\b(for|at|birr|etb|of|today|i sold|sold)\b", "", name, flags=re.IGNORECASE
        )
        name = re.sub(r"\s+", " ", name).strip() or "Unlabeled item"

        items.append({"name": name, "qty": qty, "price": price})

    return items
