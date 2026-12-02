"""Generate synthetic daily expense data for training the ML models.

Run:  python ml/generate_data.py
Output: ml/data/expenses_synthetic.csv

Rules built into the data (so the models have real patterns to learn):
- Food is the biggest everyday category.
- Shopping and Entertainment are higher on weekends, Transport on weekdays.
- Bills (2-3 per month) are paid in the first 5 days of each month.
- December has extra Shopping and Entertainment spending.
- Each user has their own spending level and favourite categories.
- About 1.5% of expenses are random spikes (4x to 10x normal). They are
  marked 1 in the hidden column "is_anomaly" (used only to check the
  anomaly model, never as an input feature).
"""
import calendar
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd

SEED = 42                      # fixed seed: same data every run
N_USERS = 100
START_YEAR = 2024
N_MONTHS = 24                  # Jan 2024 to Dec 2025
SPIKE_CHANCE = 0.015
OUTPUT_FILE = Path(__file__).parent / "data" / "expenses_synthetic.csv"

# Typical (median) amount in LKR for one expense
MEDIAN_AMOUNT = {
    "Food": 750, "Transport": 400, "Bills": 4500, "Shopping": 1500,
    "Health": 1500, "Education": 2500, "Entertainment": 1000, "Other": 800,
}

# Everyday categories (Bills are created separately at the start of the month)
DAILY_CATEGORIES = ["Food", "Transport", "Shopping", "Health",
                    "Education", "Entertainment", "Other"]
WEEKDAY_WEIGHTS = np.array([40, 20, 8, 4, 3, 6, 9], dtype=float)
WEEKEND_WEIGHTS = np.array([42, 8, 20, 3, 2, 15, 10], dtype=float)

DECEMBER_BOOST = {"Shopping": 1.3, "Entertainment": 1.3}


def make_user_profile(rng):
    """Each user gets a spending level and slightly different category tastes."""
    level = rng.lognormal(mean=0.0, sigma=0.35)
    taste = rng.lognormal(mean=0.0, sigma=0.25, size=len(DAILY_CATEGORIES))
    weekday = WEEKDAY_WEIGHTS * taste
    weekend = WEEKEND_WEIGHTS * taste
    return {
        "level": level,
        "weekday_p": weekday / weekday.sum(),
        "weekend_p": weekend / weekend.sum(),
    }


def random_amount(rng, category, level):
    """Amount in LKR: a log-normal around the category median, rounded to Rs. 10."""
    amount = MEDIAN_AMOUNT[category] * level * rng.lognormal(mean=0.0, sigma=0.5)
    return max(10.0, round(amount / 10) * 10)


def make_expense(rng, user_id, day, category, level):
    """Build one expense row. With a small chance it becomes a spike (anomaly)."""
    amount = random_amount(rng, category, level)
    if day.month == 12:
        amount *= DECEMBER_BOOST.get(category, 1.0)
    is_anomaly = 0
    if category != "Bills" and rng.random() < SPIKE_CHANCE:
        amount = round(amount * rng.uniform(4, 10) / 10) * 10
        is_anomaly = 1
    return {"user_id": user_id, "date": day.isoformat(), "amount": round(amount, 2),
            "category": category, "is_anomaly": is_anomaly}


def make_month(rng, user_id, profile, year, month):
    """All expenses of one user in one month."""
    rows = []
    level = profile["level"]

    # 2-3 bills in the first 5 days
    for _ in range(rng.integers(2, 4)):
        day = date(year, month, int(rng.integers(1, 6)))
        rows.append(make_expense(rng, user_id, day, "Bills", level))

    # Everyday spending: more expenses and a different mix on weekends
    for day_number in range(1, calendar.monthrange(year, month)[1] + 1):
        day = date(year, month, day_number)
        is_weekend = day.weekday() >= 5
        count = rng.poisson(1.5 if is_weekend else 1.0)
        probabilities = profile["weekend_p"] if is_weekend else profile["weekday_p"]
        for category in rng.choice(DAILY_CATEGORIES, size=count, p=probabilities):
            rows.append(make_expense(rng, user_id, day, str(category), level))
    return rows


def generate_dataset():
    """Build the full dataset for all users and months."""
    rng = np.random.default_rng(SEED)
    rows = []
    for user_id in range(1, N_USERS + 1):
        profile = make_user_profile(rng)
        for offset in range(N_MONTHS):
            year = START_YEAR + offset // 12
            month = offset % 12 + 1
            rows.extend(make_month(rng, user_id, profile, year, month))
    return pd.DataFrame(rows).sort_values(["user_id", "date"]).reset_index(drop=True)


def print_summary(data):
    """Short report so you can check the data looks sensible."""
    print(f"Rows: {len(data)}")
    print(f"Users: {data['user_id'].nunique()}")
    print(f"Dates: {data['date'].min()} to {data['date'].max()}")
    print(f"Spikes (is_anomaly=1): {data['is_anomaly'].sum()} "
          f"({data['is_anomaly'].mean() * 100:.2f}%)")
    print("Share of total spending by category (%):")
    print((data.groupby("category")["amount"].sum() / data["amount"].sum() * 100)
          .round(1).sort_values(ascending=False).to_string())


if __name__ == "__main__":
    dataset = generate_dataset()
    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    dataset.to_csv(OUTPUT_FILE, index=False)
    print(f"Saved {OUTPUT_FILE}")
    print_summary(dataset)
