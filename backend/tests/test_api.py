"""Tests for the Flask endpoints. Run from the backend folder: pytest"""
from datetime import date

import pytest

from app import create_app


@pytest.fixture(scope="module")
def client():
    return create_app().test_client()


def current_month_body(budget=50000):
    """Request for the current month, with expenses on day 1 (always counted)."""
    month = date.today().strftime("%Y-%m")
    expenses = [{"id": i, "amount": 1000 + i, "category": "Food",
                 "date": f"{month}-01", "description": ""} for i in range(6)]
    return {"month": month, "budget": budget, "expenses": expenses}


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_analyze_returns_all_sections(client):
    response = client.post("/analyze", json=current_month_body())
    assert response.status_code == 200
    data = response.get_json()
    assert set(data) == {"summary", "forecast", "category_shares",
                         "high_spending_categories", "anomalies", "recommendations"}
    assert set(data["summary"]) == {"total_spent", "remaining", "days_elapsed", "days_in_month"}
    assert set(data["forecast"]) == {"predicted_month_end", "will_exceed_budget", "method"}


def test_analyze_rejects_bad_data_with_clear_message(client):
    body = current_month_body()
    body["expenses"][0]["amount"] = -10
    response = client.post("/analyze", json=body)
    assert response.status_code == 400
    assert "amount" in response.get_json()["error"]


def test_analyze_rejects_non_json(client):
    response = client.post("/analyze", data="hello", content_type="text/plain")
    assert response.status_code == 400
    assert "error" in response.get_json()


@pytest.mark.parametrize("origin", ["http://localhost:8080", "null"])  # "null" = page opened from a file
def test_cors_header_is_sent(client, origin):
    response = client.get("/health", headers={"Origin": origin})
    assert response.headers.get("Access-Control-Allow-Origin") in ("*", origin)
