# CLAUDE.md - Project rules

Smart Expense & Budget Tracker (final year project). Keep everything simple and easy to explain in a viva.

## Tech stack (do not change without asking)
- Frontend: plain HTML, CSS, JavaScript (no React, no build step). Chart.js. Data in localStorage.
- Backend: Python 3 + Flask + flask-cors.
- ML: pandas, numpy, scikit-learn, joblib. Notebook only (`ml/train_model.ipynb`).
- Tests: pytest (backend/ML), manual checklist (frontend).
- Currency: LKR (Rs.).

## Folders
- `frontend/` index.html, css/style.css, js/{app,storage,budget,api,charts}.js
- `backend/` app.py, analyzer.py, requirements.txt, tests/
- `ml/` generate_data.py, data/, train_model.ipynb, models/
- `docs/` notes and diagrams

## Working rules
1. Build ONE phase at a time (phases are listed in README.md). Stop after each phase.
2. After each phase: explain simply, say how to run/test, give a conventional commit message.
3. Never push to git without asking. Ask when something is unclear.
4. Small functions, short comments, clear names, no unused code, do not over-engineer.
5. Never invent data or metrics. Report only numbers from real runs.

## Data contract
- Expense: `{ id, amount, category, date (YYYY-MM-DD), description }`
- localStorage keys: `set_expenses`, `set_budgets` (e.g. `{ "2026-12": 50000 }`)
- Categories: Food, Transport, Bills, Shopping, Health, Education, Entertainment, Other
- API: `POST /analyze`, `GET /health` (shape defined in the original project prompt)

## Environment
- Windows, Python 3.15.2. Use `python` (not `python3`).
