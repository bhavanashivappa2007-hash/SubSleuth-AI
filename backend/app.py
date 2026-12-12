
from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import re
import sqlite3
import os

from collections import defaultdict
from datetime import timedelta

from trial_detector import detect_trial_expiry
from duplicate_detector import detect_duplicates


app = Flask(__name__)
CORS(app)


# ----------------------------------
# SQLITE DATABASE
# ----------------------------------

DB_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "subsleuth.db"
)


def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS trials (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                service TEXT NOT NULL,
                start_date TEXT NOT NULL,
                duration_days INTEGER NOT NULL,
                expected_charge REAL NOT NULL
            )
        """)

    print("SQLite database initialized successfully!")


def get_saved_trials():
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row

        rows = conn.execute("""
            SELECT id, service, start_date,
                   duration_days, expected_charge
            FROM trials
            ORDER BY id ASC
        """).fetchall()

    saved_trials = []

    for row in rows:
        trial_input = {
            "service": row["service"],
            "start_date": row["start_date"],
            "duration_days": row["duration_days"],
            "expected_charge": row["expected_charge"]
        }

        analysis = detect_trial_expiry([trial_input])

        if analysis:
            saved_trials.append({
                "id": row["id"],
                **analysis[0]
            })

    return saved_trials


init_db()


# ----------------------------------
# MERCHANT NAME CLEANING
# ----------------------------------

def normalize_merchant(description):

    text = str(description).upper()

    text = re.sub(
        r'\b(UPI|PAYMENT|DEBIT|PURCHASE|AUTOPAY|SUBSCRIPTION|POS|ONLINE)\b',
        ' ',
        text
    )

    text = re.sub(r'[^A-Z0-9 ]', ' ', text)

    return " ".join(text.split())


# ----------------------------------
# NEXT PAYMENT PREDICTION
# ----------------------------------

def predict_next_payment(last_date, frequency):

    if frequency == "Monthly":
        next_date = last_date + pd.DateOffset(months=1)

    elif frequency == "Weekly":
        next_date = last_date + timedelta(days=7)

    elif frequency == "Fortnightly":
        next_date = last_date + timedelta(days=14)

    else:
        return None

    return next_date.strftime("%Y-%m-%d")


# ----------------------------------
# RECURRING SUBSCRIPTION DETECTION
# ----------------------------------

def detect_recurring(transactions):

    groups = defaultdict(list)

    for item in transactions:
        merchant = normalize_merchant(item["description"])

        if merchant:
            groups[merchant].append(item)

    results = []

    for merchant, records in groups.items():

        if len(records) < 2:
            continue

        records.sort(key=lambda x: x["date"])

        dates = pd.to_datetime(
            [record["date"] for record in records]
        )

        amounts = [record["amount"] for record in records]

        gaps = [
            (dates[i] - dates[i - 1]).days
            for i in range(1, len(dates))
        ]

        average_gap = sum(gaps) / len(gaps)

        if 25 <= average_gap <= 35:
            frequency = "Monthly"
            monthly_amount = amounts[-1]

        elif 6 <= average_gap <= 8:
            frequency = "Weekly"
            monthly_amount = amounts[-1] * 4.33

        elif 12 <= average_gap <= 16:
            frequency = "Fortnightly"
            monthly_amount = amounts[-1] * 2.17

        else:
            continue

        previous_amount = amounts[0]
        latest_amount = amounts[-1]

        latest_payment_date = dates[-1]

        predicted_date = predict_next_payment(
            latest_payment_date,
            frequency
        )

        price_increased = latest_amount > previous_amount

        increase_amount = max(
            latest_amount - previous_amount, 0
        )

        increase_percentage = (
            (increase_amount / previous_amount) * 100
            if previous_amount > 0 else 0
        )

        results.append({

            "merchant": merchant,
            "name": merchant,
            "frequency": frequency,

            "amount": round(latest_amount, 2),
            "monthly_estimate": round(monthly_amount, 2),

            "transactions_found": len(records),

            "latest_payment_date": (
                latest_payment_date.strftime("%Y-%m-%d")
            ),

            "predicted_next_payment_date": predicted_date,

            "price_increased": price_increased,

            "previous_amount": round(previous_amount, 2),
            "latest_amount": round(latest_amount, 2),

            "increase_amount": round(increase_amount, 2),
            "increase_percentage": round(increase_percentage, 2),

            "confidence": "High" if len(records) >= 3 else "Review"

        })

    return results


# ----------------------------------
# POTENTIAL SUBSCRIPTION OVERLAPS
# ----------------------------------

def detect_potential_overlaps(subscriptions):

    categories = {

        "Video Streaming": [
            "NETFLIX", "PRIME VIDEO", "AMAZON PRIME",
            "DISNEY", "HOTSTAR", "JIOHOTSTAR",
            "SONYLIV", "ZEE5"
        ],

        "Music Streaming": [
            "SPOTIFY", "YOUTUBE MUSIC", "APPLE MUSIC",
            "GAANA", "WYNK", "JIOSAAVN"
        ],

        "Cloud Storage": [
            "GOOGLE ONE", "ICLOUD", "DROPBOX", "ONEDRIVE"
        ]

    }

    overlaps = []

    for category, services in categories.items():

        matched = []

        for subscription in subscriptions:

            merchant = subscription["merchant"].upper()

            if any(service in merchant for service in services):
                matched.append(subscription)

        if len(matched) > 1:

            overlaps.append({

                "category": category,

                "services": [
                    {
                        "merchant": item["merchant"],
                        "amount": item["amount"],
                        "monthly_estimate": item["monthly_estimate"]
                    }
                    for item in matched
                ],

                "message": (
                    "Multiple subscriptions detected in the same "
                    "service category. Review whether you need all of them."
                )

            })

    return overlaps


# ----------------------------------
# HOME ROUTE
# ----------------------------------

@app.route("/")
def home():

    return jsonify({
        "message": "SubSleuth AI Backend is Running!",
        "status": "success"
    })


# ----------------------------------
# HEALTH CHECK
# ----------------------------------

@app.route("/api/health")
def health():

    return jsonify({
        "status": "healthy"
    })


# ----------------------------------
# GET SAVED TRIALS
# ----------------------------------

@app.route("/api/trials", methods=["GET"])
def get_trials():

    trials = get_saved_trials()

    return jsonify({
        "status": "success",
        "trial_count": len(trials),
        "trials": trials
    })


# ----------------------------------
# ADD / SAVE TRIALS
# ----------------------------------

@app.route("/api/trials", methods=["POST"])
def analyze_trials():

    data = request.get_json(silent=True) or {}

    # New frontend: one trial at a time
    if "trial" in data:

        trial_list = [data["trial"]]
        replace_all = False

    # Compatibility with the previous frontend
    elif "trials" in data:

        trial_list = data["trials"]
        replace_all = True

    else:

        return jsonify({
            "error": "Please provide trial details."
        }), 400

    if not isinstance(trial_list, list) or not trial_list:

        return jsonify({
            "error": "Please provide at least one valid trial."
        }), 400

    valid_trials = []

    for trial in trial_list:

        if not isinstance(trial, dict):

            return jsonify({
                "error": "Invalid trial information."
            }), 400

        analysis = detect_trial_expiry([trial])

        if not analysis:

            return jsonify({
                "error": "Invalid trial details. Check all fields."
            }), 400

        valid_trials.append({
            "service": str(trial["service"]).strip(),
            "start_date": str(trial["start_date"]),
            "duration_days": int(trial["duration_days"]),
            "expected_charge": float(trial["expected_charge"])
        })

    with sqlite3.connect(DB_PATH) as conn:

        if replace_all:

            conn.execute("DELETE FROM trials")

        for trial in valid_trials:

            conn.execute("""
                INSERT INTO trials (
                    service,
                    start_date,
                    duration_days,
                    expected_charge
                )
                VALUES (?, ?, ?, ?)
            """, (
                trial["service"],
                trial["start_date"],
                trial["duration_days"],
                trial["expected_charge"]
            ))

    saved_trials = get_saved_trials()

    return jsonify({
        "status": "success",
        "trial_count": len(saved_trials),
        "trials": saved_trials
    })


# ----------------------------------
# DELETE SAVED TRIAL
# ----------------------------------

@app.route("/api/trials/<int:trial_id>", methods=["DELETE"])
def delete_trial(trial_id):

    with sqlite3.connect(DB_PATH) as conn:

        cursor = conn.execute(
            "DELETE FROM trials WHERE id = ?",
            (trial_id,)
        )

        if cursor.rowcount == 0:

            return jsonify({
                "error": "Trial not found."
            }), 404

    return jsonify({
        "status": "success",
        "message": "Trial deleted successfully.",
        "trial_id": trial_id
    })


# ----------------------------------
# CSV UPLOAD AND ANALYSIS
# ----------------------------------

@app.route("/api/upload", methods=["POST"])
def upload_statement():

    if "file" not in request.files:

        return jsonify({
            "error": "Please upload a CSV file"
        }), 400

    file = request.files["file"]

    if not file.filename.lower().endswith(".csv"):

        return jsonify({
            "error": "Only CSV files are supported"
        }), 400

    try:

        df = pd.read_csv(file, encoding="utf-8-sig")

        columns = {
            str(col).strip().lower(): col
            for col in df.columns
        }

        date_col = next(
            (
                columns[c]
                for c in ["date", "transaction date", "txn date"]
                if c in columns
            ),
            None
        )

        description_col = next(
            (
                columns[c]
                for c in ["description", "details", "narration", "merchant"]
                if c in columns
            ),
            None
        )

        amount_col = next(
            (
                columns[c]
                for c in ["amount", "debit", "withdrawal"]
                if c in columns
            ),
            None
        )

        if not date_col or not description_col or not amount_col:

            return jsonify({
                "error": "CSV must contain Date, Description and Amount columns",
                "available_columns": df.columns.tolist()
            }), 400

        # DATE PARSING

        raw_dates = df[date_col].astype(str).str.strip()

        iso_mask = raw_dates.str.match(
            r"^\d{4}[-/]\d{1,2}[-/]\d{1,2}"
        )

        df["parsed_date"] = pd.NaT

        df.loc[iso_mask, "parsed_date"] = pd.to_datetime(
            raw_dates[iso_mask],
            errors="coerce",
            dayfirst=False
        )

        df.loc[~iso_mask, "parsed_date"] = pd.to_datetime(
            raw_dates[~iso_mask],
            errors="coerce",
            dayfirst=True
        )

        # AMOUNT CLEANING

        amount_values = (
            df[amount_col]
            .astype(str)
            .str.replace(",", "", regex=False)
            .str.replace("₹", "", regex=False)
            .str.replace("Rs.", "", regex=False)
            .str.replace("INR", "", regex=False)
            .str.strip()
        )

        df["parsed_amount"] = pd.to_numeric(
            amount_values,
            errors="coerce"
        )

        df = df.dropna(
            subset=["parsed_date", "parsed_amount"]
        )

        # Assumes selected amount column contains outgoing expenses.
        df["parsed_amount"] = df["parsed_amount"].abs()

        df = df[df["parsed_amount"] > 0]

        # CREATE TRANSACTIONS

        transactions = []

        for _, row in df.iterrows():

            transactions.append({

                "date": row["parsed_date"].strftime("%Y-%m-%d"),

                "description": str(row[description_col]),

                "amount": float(row["parsed_amount"])

            })

        # DETECT SUBSCRIPTIONS

        subscriptions = detect_recurring(transactions)

        # DETECT DUPLICATE TRANSACTIONS

        duplicate_transactions = []

        for item in transactions:

            duplicate_transactions.append({

                "merchant": normalize_merchant(
                    item["description"]
                ),

                "date": item["date"],

                "amount": item["amount"]

            })

        duplicate_alerts = detect_duplicates(
            duplicate_transactions
        )

        # MONTHLY SPENDING

        monthly_total = sum(
            item["monthly_estimate"]
            for item in subscriptions
        )

        # PRICE ALERTS

        price_alerts = [
            item for item in subscriptions
            if item["price_increased"]
        ]

        # POTENTIAL OVERLAPS

        potential_overlaps = detect_potential_overlaps(
            subscriptions
        )

        # UPCOMING PAYMENTS

        upcoming_payments = [

            {
                "merchant": item["merchant"],
                "amount": item["amount"],
                "frequency": item["frequency"],
                "latest_payment_date": item["latest_payment_date"],
                "predicted_next_payment_date": item["predicted_next_payment_date"]
            }

            for item in subscriptions

        ]

        # FINAL RESPONSE

        return jsonify({

            "status": "success",

            "transactions_analyzed": len(transactions),

            "subscription_count": len(subscriptions),

            "monthly_recurring_spend": round(
                monthly_total, 2
            ),

            "price_alert_count": len(price_alerts),

            "subscriptions": subscriptions,

            "price_alerts": price_alerts,

            "potential_overlaps": potential_overlaps,

            "duplicate_alerts": duplicate_alerts,

            "upcoming_payments": upcoming_payments

        })

    except Exception as e:

        print("UPLOAD ERROR:", str(e))

        return jsonify({
            "error": str(e)
        }), 500


# ----------------------------------
# RUN APPLICATION
# ----------------------------------

if __name__ == "__main__":

    app.run(
        debug=True,
        port=5000
    )
