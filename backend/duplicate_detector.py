
from collections import defaultdict
from datetime import datetime
import math


def detect_duplicates(transactions):
    grouped = defaultdict(list)

    # Group transactions by merchant
    for transaction in transactions:
        merchant = str(
            transaction.get("merchant", "")
        ).strip().upper()

        try:
            date = datetime.strptime(
                str(transaction.get("date", ""))[:10],
                "%Y-%m-%d"
            ).date()

            amount = float(transaction.get("amount", 0))

            if not merchant or not math.isfinite(amount) or amount <= 0:
                continue

            grouped[merchant].append({
                "date": date,
                "amount": amount
            })

        except (ValueError, TypeError):
            continue

    duplicates = []

    # Detect similar charges within 3 days
    for merchant, records in grouped.items():

        records.sort(key=lambda x: x["date"])

        used = set()

        for i, transaction in enumerate(records):

            if i in used:
                continue

            base_amount = transaction["amount"]
            base_date = transaction["date"]

            # Allow a small amount difference
            tolerance = max(1.0, base_amount * 0.01)

            matched = [i]

            for j in range(i + 1, len(records)):

                if j in used:
                    continue

                candidate = records[j]

                date_difference = (
                    candidate["date"] - base_date
                ).days

                # Stop when transactions are more than 3 days apart
                if date_difference > 3:
                    break

                amount_difference = abs(
                    candidate["amount"] - base_amount
                )

                if amount_difference <= tolerance:
                    matched.append(j)

            if len(matched) > 1:

                matched_records = [
                    records[index] for index in matched
                ]

                used.update(matched)

                dates = [
                    record["date"].isoformat()
                    for record in matched_records
                ]

                months = sorted(set(
                    record["date"].strftime("%Y-%m")
                    for record in matched_records
                ))

                month_label = (
                    months[0]
                    if len(months) == 1
                    else f"{months[0]} to {months[-1]}"
                )

                amounts = [
                    round(record["amount"], 2)
                    for record in matched_records
                ]

                duplicates.append({
                    "merchant": merchant,
                    "month": month_label,
                    "count": len(matched_records),
                    "amounts": amounts,
                    "dates": dates,
                    "message": (
                        f"{merchant} has {len(matched_records)} "
                        "similar transactions within 3 days. "
                        "Please review these charges."
                    )
                })

    return duplicates
