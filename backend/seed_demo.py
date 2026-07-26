"""
seed_demo.py
------------
One-off script to generate realistic backdated demo data for the
hackathon presentation. NOT part of the running app — run this once
before the demo, not something the app calls itself.

Writes directly to the database (bypassing the API) because the normal
/entries endpoint always timestamps "now" — there's no backdating through
the real app, which is correct behavior for a real product but useless
for seeding a believable multi-day history.
"""

import random
from datetime import datetime, timedelta, timezone
from database import SessionLocal, LedgerEntry, Business

BUSINESS_ID = 3  # Selam Grocery — change this if you seed a different business

# Realistic grocery items with a believable price range, so the ledger
# looks like plausible shop activity, not obviously synthetic data.
ITEMS = [
    ("teff", 3500, 5000),
    ("onions", 200, 400),
    ("cooking oil", 800, 1200),
    ("sugar", 600, 900),
    ("rice", 1500, 2200),
    ("bread", 100, 200),
    ("eggs (tray)", 300, 450),
    ("soap", 150, 250),
]

NUM_DAYS = 22  # enough to push the confidence rating to "High" (needs 14+)


def seed():
    db = SessionLocal()

    biz = db.query(Business).filter(Business.id == BUSINESS_ID).first()
    if not biz:
        print(f"No business with id {BUSINESS_ID} — create it first.")
        return

    today = datetime.now(timezone.utc).date()
    total_sales_created = 0
    total_payments_created = 0

    for days_ago in range(NUM_DAYS, 0, -1):
        entry_date = today - timedelta(days=days_ago)
        # Vary how many sales happen per day (2-5) for realistic variation
        num_sales_today = random.randint(2, 5)
        day_total = 0

        for _ in range(num_sales_today):
            item_name, low, high = random.choice(ITEMS)
            price = random.randint(low, high)
            qty = random.choice([1, 1, 1, 2, 3])  # mostly qty 1, occasionally more
            line_total = price * qty

            entry = LedgerEntry(
                business_id=BUSINESS_ID,
                raw_text=f"sold {qty} {item_name} for {price} birr",
                item_name=item_name,
                quantity=qty,
                unit_price=price,
                line_total=line_total,
                entry_type="sale",
                logged_at=datetime.combine(
                    entry_date, datetime.min.time(), tzinfo=timezone.utc
                ) + timedelta(hours=random.randint(8, 19)),  # shop hours
            )
            db.add(entry)
            total_sales_created += 1
            day_total += line_total

        # Realistic partial-payment pattern: most days, only 60-90% of that
        # day's sales actually get collected in cash right away — this is
        # what makes the Receivables tab show a believable, non-zero gap.
        if random.random() < 0.85:  # most days have at least one payment
            collected_fraction = random.uniform(0.6, 0.9)
            payment_amount = round(day_total * collected_fraction)

            payment = LedgerEntry(
                business_id=BUSINESS_ID,
                raw_text=f"received {payment_amount} birr via telebirr",
                item_name="payment",
                quantity=1,
                unit_price=payment_amount,
                line_total=payment_amount,
                entry_type="payment_received",
                logged_at=datetime.combine(
                    entry_date, datetime.min.time(), tzinfo=timezone.utc
                ) + timedelta(hours=random.randint(9, 20)),
            )
            db.add(payment)
            total_payments_created += 1

    db.commit()
    db.close()
    print(f"Seeded {total_sales_created} sales and {total_payments_created} payments across {NUM_DAYS} days for business {BUSINESS_ID}.")


if __name__ == "__main__":
    seed()