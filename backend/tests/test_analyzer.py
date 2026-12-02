"""Tests for analyzer.py (the analysis logic). Run from the backend folder: pytest"""
from datetime import date

import pytest

import analyzer

TODAY = date(2026, 12, 20)  # fixed "today" so the tests give the same result every day


@pytest.fixture(scope="module")
def models():
    return analyzer.load_models()


def expense(day, amount, category="Food", month="2026-12", item_id=None):
    return {"id": item_id or f"{month}-{day}-{amount}-{category}", "amount": amount,
            "category": category, "date": f"{month}-{day:02d}", "description": ""}


def run(models, expenses, budget=50000, month="2026-12"):
    return analyzer.analyze({"month": month, "budget": budget, "expenses": expenses}, models, today=TODAY)


# ---------- Summary ----------

def test_summary_values(models):
    result = run(models, [expense(1, 1000), expense(2, 500)], budget=5000)
    assert result["summary"] == {"total_spent": 1500, "remaining": 3500,
                                 "days_elapsed": 20, "days_in_month": 31}


def test_expenses_of_other_months_are_ignored(models):
    result = run(models, [expense(1, 1000), expense(5, 9999, month="2026-11")])
    assert result["summary"]["total_spent"] == 1000


def test_expense_after_today_is_not_counted(models):
    result = run(models, [expense(1, 1000), expense(25, 7000)])
    assert result["summary"]["total_spent"] == 1000


# ---------- Forecast ----------

def test_fallback_forecast_with_fewer_than_5_expenses(models):
    result = run(models, [expense(1, 1000), expense(2, 1000), expense(3, 1000)])
    assert result["forecast"]["predicted_month_end"] == pytest.approx(3000 / 20 * 31)
    assert "fewer than 5" in result["forecast"]["method"]


def test_model_forecast_with_5_or_more_expenses(models):
    expenses = [expense(day, 1000) for day in range(1, 7)]
    result = run(models, expenses)
    assert "Ridge" in result["forecast"]["method"]
    assert result["forecast"]["predicted_month_end"] >= 6000


def test_completed_month_forecast_is_actual_total(models):
    result = run(models, [expense(3, 1200, month="2026-10")], month="2026-10")
    assert result["forecast"]["predicted_month_end"] == 1200
    assert "complete" in result["forecast"]["method"]


def test_future_month_has_nothing_to_analyse(models):
    result = run(models, [expense(3, 1200, month="2027-01")], month="2027-01")
    assert result["summary"]["days_elapsed"] == 0
    assert result["forecast"]["predicted_month_end"] == 0
    assert result["recommendations"][0]["type"] == "info"


def test_will_exceed_budget_flag(models):
    expenses = [expense(1, 1000), expense(2, 1000), expense(3, 1000)]  # pace = Rs. 4,650
    assert run(models, expenses, budget=4000)["forecast"]["will_exceed_budget"] is True
    assert run(models, expenses, budget=6000)["forecast"]["will_exceed_budget"] is False


def test_no_budget_gives_null_flag(models):
    result = run(models, [expense(1, 1000)], budget=None)
    assert result["forecast"]["will_exceed_budget"] is None
    assert result["summary"]["remaining"] is None


# ---------- Category shares and high spending ----------

def test_category_shares_sorted_and_add_up(models):
    result = run(models, [expense(1, 3000, "Food"), expense(2, 1000, "Bills")])
    shares = result["category_shares"]
    assert [s["category"] for s in shares] == ["Food", "Bills"]
    assert shares[0]["percent"] == 75.0
    assert sum(s["percent"] for s in shares) == pytest.approx(100, abs=0.2)


def test_high_spending_category_detected(models):
    result = run(models, [expense(1, 8000, "Food"), expense(2, 2000, "Bills")])
    assert "Food" in result["high_spending_categories"]


# ---------- Anomalies ----------

def test_zscore_used_for_small_data(models):
    expenses = [expense(day, 600) for day in range(1, 6)] + [expense(6, 30000, item_id="spike")]
    anomalies = run(models, expenses)["anomalies"]
    assert [a["id"] for a in anomalies] == ["spike"]
    assert "standard deviations" in anomalies[0]["reason"]


def test_isolation_forest_used_for_20_or_more_records(models):
    expenses = [expense(1 + i % 18, 700 + 10 * i) for i in range(25)] + [expense(10, 60000, item_id="spike")]
    anomalies = run(models, expenses)["anomalies"]
    assert "spike" in [a["id"] for a in anomalies]
    assert "times the typical" in anomalies[0]["reason"]


def test_normal_expenses_are_not_flagged(models):
    expenses = [expense(1 + i % 18, 700 + 10 * i) for i in range(25)]
    assert run(models, expenses)["anomalies"] == []


# ---------- Recommendations ----------

def test_pace_recommendation_has_excess_and_daily_limit(models):
    expenses = [expense(1, 1000), expense(2, 1000), expense(3, 1000)]
    advice = run(models, expenses, budget=4000)["recommendations"][0]
    assert advice["type"] == "budget"
    assert "exceed your budget by Rs. 650" in advice["message"]
    assert "under Rs. 91" in advice["message"]
    assert advice["potential_saving"] == pytest.approx(650)


def test_already_over_budget_recommendation(models):
    advice = run(models, [expense(1, 3000)], budget=1000)["recommendations"][0]
    assert "already over your budget by Rs. 2,000" in advice["message"]


def test_on_track_recommendation(models):
    advice = run(models, [expense(1, 1000)], budget=50000)["recommendations"][0]
    assert advice["type"] == "info"
    assert "on track" in advice["message"]


def test_category_recommendation_has_saving(models):
    result = run(models, [expense(1, 8000, "Food"), expense(2, 2000, "Bills")], budget=50000)
    food_advice = [r for r in result["recommendations"] if r["type"] == "category"][0]
    assert "Food is 80%" in food_advice["message"]
    assert food_advice["potential_saving"] > 0


def test_no_expenses_gives_info_message(models):
    result = run(models, [])
    assert result["category_shares"] == []
    assert result["recommendations"][0]["type"] == "info"


# ---------- Request validation ----------

@pytest.mark.parametrize("body", [
    "not an object",
    {"month": "2026-13", "budget": 100, "expenses": []},
    {"month": "December", "budget": 100, "expenses": []},
    {"month": "2026-12", "budget": -5, "expenses": []},
    {"month": "2026-12", "budget": "lots", "expenses": []},
    {"month": "2026-12", "budget": 100, "expenses": "none"},
    {"month": "2026-12", "budget": 100, "expenses": [{"amount": 0, "category": "Food", "date": "2026-12-01"}]},
    {"month": "2026-12", "budget": 100, "expenses": [{"amount": 5, "category": "Pets", "date": "2026-12-01"}]},
    {"month": "2026-12", "budget": 100, "expenses": [{"amount": 5, "category": "Food", "date": "2026-02-30"}]},
    {"month": "2026-12", "budget": 100, "expenses": [{"amount": 5, "category": "Food", "date": "01/12/2026"}]},
    {"month": "2026-12", "budget": 100, "expenses": ["text"]},
])
def test_bad_requests_raise_value_error(models, body):
    with pytest.raises(ValueError):
        analyzer.analyze(body, models, today=TODAY)
