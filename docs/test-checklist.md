# Manual test checklist (frontend)

Open `frontend/index.html` in a browser. Tick each item after checking it.

## Expenses
- [ ] Empty amount, 0 and negative amounts show an error and are not saved.
- [ ] Amount above Rs. 100,000,000 shows "too large" error.
- [ ] Missing category or date shows an error.
- [ ] A valid expense appears in the table and the form clears.
- [ ] Delete removes the row (after confirming) and the totals update.
- [ ] Refresh the page: expenses are still there (localStorage).

## Budget
- [ ] Budget of 0, negative or above Rs. 100,000,000 shows an error.
- [ ] Saved budget shows Budget, Total Spent, Remaining and % Used.
- [ ] Progress bar is green below 80%, yellow from 80%, red above 100%.
- [ ] Alert text matches the bar colour.

## Filters, charts, export
- [ ] Category and month filters change the table and the filtered total.
- [ ] Clear Filters shows all expenses again.
- [ ] Both charts update after adding or deleting an expense.
- [ ] Export CSV downloads a file that opens in Excel with correct columns.

## Insights (backend running: `python app.py`)
- [ ] Get Insights shows forecast, category shares, unusual expenses and recommendations.
- [ ] With the backend stopped, a clear offline message is shown and the rest of the page still works.
- [ ] After adding an expense, the "insights outdated" note appears.
