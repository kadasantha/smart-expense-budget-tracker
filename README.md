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
Backend (from the `backend` folder, with the virtual environment active):
```
python app.py        # API on http://127.0.0.1:5000  (check: http://127.0.0.1:5000/health)
pytest               # run the tests
```
Frontend: open `frontend/index.html` in a browser (no server needed).

To regenerate the data and models: `python ml/generate_data.py`, then run `ml/train_model.ipynb` (Kernel > Restart & Run All).

## Build phases
| Phase | Content | Status |
|---|---|---|
| 0 | Project setup | done |
| 1 | Expense form, validation, table, delete | done |
| 2 | localStorage save/load | done |
| 3 | Budget, totals, progress bar, alerts | done |
| 4 | Filters and charts | done |
| 5 | Synthetic data generator | done |
| 6 | ML training notebook | done |
| 7 | Flask API + pytest | done |
| 8 | Connect frontend to API (Insights panel) | done |
| 9 | Testing, polish, final README | done |

## Testing
- Backend: `pytest` in `backend/` (36 tests passed on the last run).
- Frontend: manual checklist in `docs/test-checklist.md`.

## Results (from `ml/models/metrics.json`)
- Forecast (month-end spending, 80/20 split by user): Ridge MAE Rs. 8,361.89, R2 0.701. The baseline (average daily spend x days) had MAE Rs. 27,945.84.
- Unusual expense detection (Isolation Forest, contamination 0.01, features ratio + category + weekday): precision 0.737, recall 0.498, F1 0.594 on the synthetic data.
- The data is synthetic, so these numbers show the method works, not how it would do on real users.
