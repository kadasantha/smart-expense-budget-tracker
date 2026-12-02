"""analyzer.py - all the analysis logic for POST /analyze (no Flask code here).

Steps: check the request -> summary -> forecast -> category shares ->
high-spending categories -> unusual expenses -> recommendations.
"""
import calendar
import json
import math
import re
from datetime import date
from pathlib import Path

import joblib
import pandas as pd

MODELS_DIR = Path(__file__).resolve().parent.parent / "ml" / "models"

CATEGORIES = ["Food", "Transport", "Bills", "Shopping",
              "Health", "Education", "Entertainment", "Other"]

# Same feature names and order as in the training notebook
FORECAST_FEATURES = ["day_of_month", "cumulative_spend", "avg_daily_spend", "weekend_spend_share"]

MIN_EXPENSES_FOR_MODEL = 5          # fewer expenses -> simple fallback forecast
MIN_RECORDS_FOR_ISOLATION_FOREST = 20  # fewer records -> Z-score instead
Z_SCORE_LIMIT = 2.5
HIGH_SHARE_PERCENT = 35             # a category above this share is "high"
ABOVE_NORMAL_FACTOR = 1.5           # or 1.5x its normal share
SAVING_PERCENT = 10                 # "cut it by 10%" advice
MAX_EXPENSES = 10000


# ---------- Loading the models (done once when the server starts) ----------

def load_models(models_dir=MODELS_DIR):
    """Load the saved forecast model, anomaly model and category statistics."""
    models_dir = Path(models_dir)
    return {
        "forecast": joblib.load(models_dir / "forecast_model.pkl"),
        "anomaly": joblib.load(models_dir / "anomaly_model.pkl"),
        "stats": json.loads((models_dir / "category_stats.json").read_text()),
    }


# ---------- Checking the request ----------

def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def parse_expense(item, position):
    """Check one expense and return it in a clean form (date becomes a date object)."""
    label = f"expenses[{position}]"
    if not isinstance(item, dict):
        raise ValueError(f"{label} must be an object.")
    if not is_number(item.get("amount")) or item["amount"] <= 0:
        raise ValueError(f"{label}.amount must be a number greater than 0.")
    if item.get("category") not in CATEGORIES:
        raise ValueError(f"{label}.category must be one of: {', '.join(CATEGORIES)}.")
    text = item.get("date")
    if not isinstance(text, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        raise ValueError(f"{label}.date must look like 2026-12-31.")
    try:
        parsed_date = date.fromisoformat(text)
    except ValueError:
        raise ValueError(f"{label}.date is not a real calendar date.")
    return {"id": item.get("id"), "amount": float(item["amount"]),
            "category": item["category"], "date": parsed_date}


def parse_request(data):
    """Return (month, budget, expenses). Raises ValueError with a clear message."""
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object.")
    month = data.get("month")
    if not isinstance(month, str) or not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", month):
        raise ValueError("month must look like 2026-12.")
    budget = data.get("budget")
    if budget is not None and (not is_number(budget) or budget < 0):
        raise ValueError("budget must be a number of 0 or more (or null).")
    expenses = data.get("expenses")
    if not isinstance(expenses, list):
        raise ValueError("expenses must be a list.")
    if len(expenses) > MAX_EXPENSES:
        raise ValueError(f"Too many expenses (maximum {MAX_EXPENSES}).")
    parsed = [parse_expense(item, i) for i, item in enumerate(expenses)]
    return month, (budget or None), parsed  # a budget of 0 means "no budget set"


# ---------- Small helpers ----------

def money(amount):
    """1500 -> 'Rs. 1,500'"""
    return f"Rs. {amount:,.0f}"


def days_elapsed_in_month(year, month, today):
    """Current month: today's day. Past month: all days. Future month: 0."""
    days_in_month = calendar.monthrange(year, month)[1]
    if (year, month) == (today.year, today.month):
        return today.day
    return days_in_month if (year, month) < (today.year, today.month) else 0


def total_of(expenses):
    return sum(expense["amount"] for expense in expenses)


# ---------- Forecast ----------

def forecast_features(expenses, days_elapsed):
    """The 4 inputs of the forecast model (same as in the notebook)."""
    spent = total_of(expenses)
    weekend = total_of([e for e in expenses if e["date"].weekday() >= 5])
    return pd.DataFrame([{
        "day_of_month": days_elapsed,
        "cumulative_spend": spent,
        "avg_daily_spend": spent / days_elapsed,
        "weekend_spend_share": weekend / spent if spent > 0 else 0.0,
    }])[FORECAST_FEATURES]


def make_forecast(expenses, days_elapsed, days_in_month, budget, models):
    """Predict the month-end total. Returns the forecast part of the response."""
    spent = total_of(expenses)
    if days_elapsed == 0:
        predicted, method = 0.0, "Month has not started yet"
    elif days_elapsed == days_in_month:
        predicted, method = spent, "Month is complete: actual total"
    elif len(expenses) < MIN_EXPENSES_FOR_MODEL:
        predicted = spent / days_elapsed * days_in_month
        method = "Average daily spend x days in month (fewer than 5 expenses)"
    else:
        model = models["forecast"]
        predicted = float(model.predict(forecast_features(expenses, days_elapsed))[0])
        method = f"{type(model).__name__} regression model"

    predicted = max(predicted, spent)  # the month total can never be below what is spent
    return {
        "predicted_month_end": round(predicted, 2),
        "will_exceed_budget": None if budget is None else predicted > budget,
        "method": method,
    }


# ---------- Category shares and high-spending categories ----------

def make_category_shares(expenses):
    """Amount and % of the total for each category that has spending, biggest first."""
    total = total_of(expenses)
    amounts = {}
    for expense in expenses:
        amounts[expense["category"]] = amounts.get(expense["category"], 0) + expense["amount"]
    shares = [{"category": name, "amount": round(amount, 2), "percent": round(amount / total * 100, 1)}
              for name, amount in amounts.items()]
    return sorted(shares, key=lambda share: share["amount"], reverse=True)


def find_high_spending(shares, stats):
    """A category is high if it is over 35% of spending, or 1.5x its normal share."""
    return [share["category"] for share in shares
            if share["percent"] > HIGH_SHARE_PERCENT
            or share["percent"] > stats[share["category"]]["normal_share"] * ABOVE_NORMAL_FACTOR]


# ---------- Unusual expenses ----------

def isolation_forest_flags(expenses, models):
    """Return a list of (expense, reason) flagged by the Isolation Forest."""
    bundle, stats = models["anomaly"], models["stats"]
    table = pd.DataFrame({
        "amount": [e["amount"] for e in expenses],
        "category_code": [bundle["categories"].index(e["category"]) for e in expenses],
        "weekday": [e["date"].weekday() for e in expenses],
        "amount_ratio": [e["amount"] / stats[e["category"]]["median"] for e in expenses],
    })[bundle["features"]]
    predictions = bundle["model"].predict(table)
    return [(e, reason_by_typical_amount(e, stats))
            for e, label in zip(expenses, predictions) if label == -1]


def zscore_flags(expenses, stats):
    """Return a list of (expense, reason) with a Z-score above the limit for its category."""
    flagged = []
    for expense in expenses:
        info = stats[expense["category"]]
        z = (expense["amount"] - info["mean"]) / info["std"]
        if z > Z_SCORE_LIMIT:
            flagged.append((expense, f"{money(expense['amount'])} is {z:.1f} standard deviations above "
                                     f"the average {expense['category']} expense ({money(info['mean'])})."))
    return flagged


def reason_by_typical_amount(expense, stats):
    typical = stats[expense["category"]]["median"]
    ratio = expense["amount"] / typical
    if ratio >= ABOVE_NORMAL_FACTOR:
        return (f"{money(expense['amount'])} is about {ratio:.1f} times the typical "
                f"{expense['category']} expense ({money(typical)}).")
    return f"This {expense['category']} expense looks unusual compared with the normal pattern."


def find_anomalies(expenses, models):
    """Isolation Forest with 20+ records, otherwise Z-score. Biggest amounts first."""
    if len(expenses) >= MIN_RECORDS_FOR_ISOLATION_FOREST:
        flagged = isolation_forest_flags(expenses, models)
    else:
        flagged = zscore_flags(expenses, models["stats"])
    flagged.sort(key=lambda pair: pair[0]["amount"], reverse=True)
    return [{"id": e["id"], "amount": round(e["amount"], 2), "category": e["category"],
             "date": e["date"].isoformat(), "reason": reason} for e, reason in flagged]


# ---------- Recommendations ----------

def budget_recommendation(spent, predicted, budget, days_elapsed, days_in_month):
    if budget is None:
        return {"type": "info", "potential_saving": 0,
                "message": "Set a monthly budget to get budget advice."}
    if spent > budget:
        return {"type": "budget", "potential_saving": round(predicted - spent, 2),
                "message": f"You are already over your budget by {money(spent - budget)}. "
                           "Avoid extra spending for the rest of the month."}
    if predicted > budget:
        daily_limit = (budget - spent) / (days_in_month - days_elapsed)
        return {"type": "budget", "potential_saving": round(predicted - budget, 2),
                "message": f"At this pace you will exceed your budget by {money(predicted - budget)}. "
                           f"Try to keep daily spending under {money(daily_limit)}."}
    return {"type": "info", "potential_saving": 0,
            "message": f"You are on track. Predicted month-end spending is {money(predicted)}, "
                       f"within your budget of {money(budget)}."}


def category_recommendation(share, predicted, stats):
    normal = stats[share["category"]]["normal_share"]
    text = f"{share['category']} is {share['percent']:.0f}% of your spending"
    if share["percent"] <= HIGH_SHARE_PERCENT:
        text += f", higher than the usual {normal:.0f}%"
    saving = predicted * share["percent"] / 100 * SAVING_PERCENT / 100
    return {"type": "category", "potential_saving": round(saving, 2),
            "message": f"{text}. Cutting it by {SAVING_PERCENT}% saves about {money(saving)} this month."}


def anomaly_recommendation(anomalies, stats):
    extra = sum(max(a["amount"] - stats[a["category"]]["median"], 0) for a in anomalies)
    return {"type": "anomaly", "potential_saving": round(extra, 2),
            "message": f"{len(anomalies)} unusual expense(s) found. Check whether they were necessary. "
                       f"Avoiding such spikes could save about {money(extra)}."}


def make_recommendations(spent, forecast, budget, days_elapsed, days_in_month,
                         shares, high_categories, anomalies, stats):
    if not shares:
        return [{"type": "info", "potential_saving": 0,
                 "message": "No expenses to analyse yet. Add expenses to get insights."}]
    predicted = forecast["predicted_month_end"]
    advice = [budget_recommendation(spent, predicted, budget, days_elapsed, days_in_month)]
    for share in shares:
        if share["category"] in high_categories:
            advice.append(category_recommendation(share, predicted, stats))
    if anomalies:
        advice.append(anomaly_recommendation(anomalies, stats))
    return advice


# ---------- Main function ----------

def analyze(data, models, today=None):
    """Build the full /analyze response. `today` can be given for testing."""
    month, budget, all_expenses = parse_request(data)
    today = today or date.today()
    year, month_number = int(month[:4]), int(month[5:])
    days_in_month = calendar.monthrange(year, month_number)[1]
    days_elapsed = days_elapsed_in_month(year, month_number, today)

    # Only expenses of this month that are dated up to today count
    expenses = [e for e in all_expenses
                if e["date"].strftime("%Y-%m") == month and e["date"].day <= days_elapsed]
    spent = total_of(expenses)

    forecast = make_forecast(expenses, days_elapsed, days_in_month, budget, models)
    shares = make_category_shares(expenses) if expenses else []
    high_categories = find_high_spending(shares, models["stats"])
    anomalies = find_anomalies(expenses, models)

    return {
        "summary": {
            "total_spent": round(spent, 2),
            "remaining": None if budget is None else round(budget - spent, 2),
            "days_elapsed": days_elapsed,
            "days_in_month": days_in_month,
        },
        "forecast": forecast,
        "category_shares": shares,
        "high_spending_categories": high_categories,
        "anomalies": anomalies,
        "recommendations": make_recommendations(spent, forecast, budget, days_elapsed, days_in_month,
                                                shares, high_categories, anomalies, models["stats"]),
    }
