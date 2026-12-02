# Smart Expense & Budget Tracker

Simple Personal Expense and Monthly Budget Web System with Machine Learning Based Spending Forecast and Recommendations.

Final year project. Currency: LKR (Rs.).

## Features
1. Expense management: add, validate, list and delete expenses.
2. Monthly budget: total spent, remaining, % used, progress bar, warnings.
3. Filters and storage: filter by category and month, data saved in the browser (localStorage).
4. ML insights: month-end spending forecast, unusual expenses, high-spending categories and recommendations.

The first three features work without the backend. Only the Insights panel needs it.

## Tech stack
- Frontend: HTML, CSS, JavaScript, Chart.js
- Backend: Python, Flask, flask-cors
- ML: pandas, numpy, scikit-learn, joblib, Jupyter notebook

## Project structure
```
frontend/   web page (index.html, css/, js/)
backend/    Flask API (app.py, analyzer.py, tests/)
ml/         data generator, training notebook, saved models
docs/       notes and diagrams
```

## Install (backend)
```
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Run
Instructions for running the backend and opening the frontend will be added as each phase is finished.

## Build phases
| Phase | Content | Status |
|---|---|---|
| 0 | Project setup | done |
| 1 | Expense form, validation, table, delete | todo |
| 2 | localStorage save/load | todo |
| 3 | Budget, totals, progress bar, alerts | todo |
| 4 | Filters and charts | todo |
| 5 | Synthetic data generator | todo |
| 6 | ML training notebook | todo |
| 7 | Flask API + pytest | todo |
| 8 | Connect frontend to API (Insights panel) | todo |
| 9 | Testing, polish, final README | todo |
