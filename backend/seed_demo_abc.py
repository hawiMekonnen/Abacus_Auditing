"""
seed_demo_abc.py
-----------------
One-off script to seed realistic backdated demo data for ABC Import PLC
(Category A / VAT). Same approach as seed_demo.py, but tuned for an import
business: fewer, larger transactions per day, rather than many small ones.
"""

import random
from datetime import datetime, timedelta, timezone
from database import SessionLocal, LedgerEntry, Business

BUSINESS_ID = 2  # ABC Import PLC

# Import/wholesale goods with realistic bulk pricing — larger amounts than
# the grocery seed, since this is a Category A (VAT) business by nature of
# higher turnover.
ITEMS = [
    ("imported electronics", 15000, 45000),
    ("bulk cooking oil (drums)", 20000, 35000),
    ("construction materials", 25000, 60000),
    ("packaged foodstuffs (pallet)", 18000, 40000),
    ("textile shipment", 30000, 70000),
    ("spare parts", 10000, 25000),
]

NUM_DAYS = 22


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
        # Import businesses have fewer, larger transactions per day than a
        # grocery shop — sometimes even zero sales on a given day.
        num_sales_today = random.choice([0, 1, 1, 2, 2, 3])
        day_total = 0

        for _ in range(num_sales_today):
            item_name, low, high = random.choice(ITEMS)
            price = random.randint(low, high)
            qty = 1
            line_total = price * qty

            entry = LedgerEntry(
                business_id=BUSINESS_ID,
                raw_text=f"sold {item_name} for {price} birr",
                item_name=item_name,
                quantity=qty,
                unit_price=price,
                line_total=line_total,
                entry_type="sale",
                logged_at=datetime.combine(
                    entry_date, datetime.min.time(), tzinfo=timezone.utc
                ) + timedelta(hours=random.randint(8, 18)),
            )
            db.add(entry)
            total_sales_created += 1
            day_total += line_total

        # VAT-liable businesses often have a bigger collection lag than
        # cash-based retail — reflect that with a lower, more varied
        # collected fraction (invoices, credit terms, etc.).
        if day_total > 0 and random.random() < 0.7:
            collected_fraction = random.uniform(0.3, 0.75)
            payment_amount = round(day_total * collected_fraction)

            payment = LedgerEntry(
                business_id=BUSINESS_ID,
                raw_text=f"received {payment_amount} birr via bank transfer",
                item_name="payment",
                quantity=1,
                unit_price=payment_amount,
                line_total=payment_amount,
                entry_type="payment_received",
                logged_at=datetime.combine(
                    entry_date, datetime.min.time(), tzinfo=timezone.utc
                ) + timedelta(hours=random.randint(9, 19)),
            )
            db.add(payment)
            total_payments_created += 1

    db.commit()
    db.close()
    print(f"Seeded {total_sales_created} sales and {total_payments_created} payments across {NUM_DAYS} days for business {BUSINESS_ID}.")


if __name__ == "__main__":
    seed()
    