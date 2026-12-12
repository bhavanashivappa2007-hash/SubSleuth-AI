
from datetime import datetime, timedelta


def detect_trial_expiry(trials):
    results = []
    today = datetime.today().date()

    for trial in trials:
        try:
            service = str(trial["service"]).strip()
            start_date = datetime.strptime(
                trial["start_date"], "%Y-%m-%d"
            ).date()

            duration = int(trial["duration_days"])
            expected_charge = float(trial["expected_charge"])

            if not service or duration < 1 or expected_charge < 0:
                continue

            expiry_date = start_date + timedelta(days=duration)
            days_left = (expiry_date - today).days

            if days_left < 0:
                status = "Trial Expired"
                alert = "Your trial has expired. Check whether billing has started."
            elif days_left == 0:
                status = "Expires Today"
                alert = "Your trial expires today. Review your subscription."
            elif days_left <= 7:
                status = "Expiring Soon"
                alert = f"Your trial expires in {days_left} days. Review before billing."
            else:
                status = "Active Trial"
                alert = f"You have {days_left} days remaining in your trial."

            results.append({
                "service": service,
                "expiry_date": expiry_date.isoformat(),
                "days_left": days_left,
                "expected_charge": expected_charge,
                "status": status,
                "alert": alert
            })

        except (KeyError, ValueError, TypeError):
            continue

    return results
