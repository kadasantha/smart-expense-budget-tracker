// app.js - add expenses (with validation), filter, show, delete and export them.
// Expenses are saved with storage.js (loaded before this file) on every change.

const CATEGORIES = [
  "Food", "Transport", "Bills", "Shopping",
  "Health", "Education", "Entertainment", "Other"
];
const MAX_DESCRIPTION = 100;

let expenses = loadExpenses(); // each: { id, amount, category, date, description }

// Save the list and show a warning if the browser refused to save
function persistExpenses() {
  const saved = saveExpenses(expenses);
  document.getElementById("storage-warning").hidden = saved;
}

// ---------- Small helpers ----------

// Today's date as YYYY-MM-DD (local time, not UTC)
function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// Check that a string is a real calendar date like 2026-12-02
function isValidDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year, month, day] = text.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day)); // UTC avoids time zone shifts
  return parsed.getUTCFullYear() === year &&
         parsed.getUTCMonth() === month - 1 &&
         parsed.getUTCDate() === day;
}

// ---------- Validation ----------

// Returns an object of error messages. Empty object = form is valid.
function validateExpense(data) {
  const errors = {};

  const amount = Number(data.amount);
  if (data.amount === "" || isNaN(amount) || amount <= 0) {
    errors.amount = "Enter an amount greater than 0.";
  } else if (amount > MAX_AMOUNT) {
    errors.amount = "Amount is too large (maximum Rs. " + formatMoney(MAX_AMOUNT) + ").";
  }
  if (!CATEGORIES.includes(data.category)) {
    errors.category = "Please choose a category.";
  }
  if (!isValidDate(data.date)) {
    errors.date = "Please choose a valid date.";
  }
  if (data.description.length > MAX_DESCRIPTION) {
    errors.description = `Description can be at most ${MAX_DESCRIPTION} characters.`;
  }
  return errors;
}

// Show the error text under each field and mark invalid inputs in red
function showErrors(errors) {
  ["amount", "category", "date", "description"].forEach(function (name) {
    document.getElementById(name + "-error").textContent = errors[name] || "";
    document.getElementById(name).classList.toggle("invalid", Boolean(errors[name]));
  });
}

// ---------- Form ----------

// Fill a <select> with the first option (placeholder) and all categories
function fillCategoryDropdown(selectId, placeholderText) {
  const select = document.getElementById(selectId);
  select.add(new Option(placeholderText, ""));
  CATEGORIES.forEach(function (name) {
    select.add(new Option(name, name));
  });
}

function readForm() {
  return {
    amount: document.getElementById("amount").value.trim(),
    category: document.getElementById("category").value,
    date: document.getElementById("date").value,
    description: document.getElementById("description").value.trim()
  };
}

function resetForm() {
  document.getElementById("expense-form").reset();
  document.getElementById("date").value = todayString();
}

function handleSubmit(event) {
  event.preventDefault();
  const data = readForm();
  const errors = validateExpense(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) return; // stop if there are errors

  expenses.push({
    id: Date.now(),
    amount: Number(data.amount),
    category: data.category,
    date: data.date,
    description: data.description
  });
  persistExpenses();
  resetForm();
  renderAll();
}

// ---------- Filters ----------

// Expenses that match the category filter (empty value = all categories)
function filterByCategory(list) {
  const category = document.getElementById("filter-category").value;
  return list.filter(function (expense) {
    return category === "" || expense.category === category;
  });
}

// Expenses that match the month filter (empty value = all months)
function filterByMonth(list) {
  const month = document.getElementById("filter-month").value;
  return list.filter(function (expense) {
    return month === "" || expense.date.startsWith(month);
  });
}

// Expenses that match both filters
function getFilteredExpenses() {
  return filterByMonth(filterByCategory(expenses));
}

function clearFilters() {
  document.getElementById("filter-category").value = "";
  document.getElementById("filter-month").value = "";
  renderAll();
}

// ---------- CSV export ----------

// Wrap a value in quotes for CSV. A leading = + - @ is neutralised so
// spreadsheet programs do not run it as a formula.
function csvCell(value) {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

// Download the expenses currently shown in the table as a .csv file
function exportCsv() {
  const rows = [["Date", "Category", "Description", "Amount"]];
  sortedExpenses(getFilteredExpenses()).forEach(function (expense) {
    rows.push([expense.date, expense.category, expense.description, expense.amount]);
  });
  const text = rows.map(function (row) { return row.map(csvCell).join(","); }).join("\r\n");

  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8;" }));
  link.download = "expenses.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

// ---------- Table ----------

// Newest first: by date, then by id (id grows with time)
function sortedExpenses(list) {
  return list.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.id - a.id;
  });
}

function makeCell(text, className) {
  const cell = document.createElement("td");
  cell.textContent = text; // textContent is safe against HTML injection
  if (className) cell.className = className;
  return cell;
}

function makeRow(expense) {
  const row = document.createElement("tr");
  row.appendChild(makeCell(expense.date));
  row.appendChild(makeCell(expense.category));
  row.appendChild(makeCell(expense.description || "-"));
  row.appendChild(makeCell(formatMoney(expense.amount), "num"));

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-danger";
  button.textContent = "Delete";
  button.addEventListener("click", function () {
    deleteExpense(expense.id);
  });
  const actionCell = document.createElement("td");
  actionCell.appendChild(button);
  row.appendChild(actionCell);

  return row;
}

// Show the filtered expenses and their total
function renderTable() {
  const shown = getFilteredExpenses();
  const body = document.getElementById("expense-body");
  body.innerHTML = "";
  sortedExpenses(shown).forEach(function (expense) {
    body.appendChild(makeRow(expense));
  });

  const total = shown.reduce(function (sum, expense) { return sum + expense.amount; }, 0);
  document.getElementById("filtered-total").textContent =
    shown.length + " expense(s), total Rs. " + formatMoney(total);

  const message = document.getElementById("empty-message");
  message.hidden = shown.length > 0;
  message.textContent = expenses.length === 0
    ? "No expenses yet. Add your first one above."
    : "No expenses match the selected filters.";
}

function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;
  expenses = expenses.filter(function (expense) {
    return expense.id !== id;
  });
  persistExpenses();
  renderAll();
}

// Redraw everything that depends on the expenses or the filters.
// The month chart ignores the month filter so you can compare months.
function renderAll() {
  renderTable();
  renderBudget();
  renderCharts(getFilteredExpenses(), filterByCategory(expenses));
  updateInsightsNotice();
}

// ---------- Sidebar menu ----------

// Highlights the menu link of the section that is currently on screen.
function initMenu() {
  const links = document.querySelectorAll(".menu-link");
  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      links.forEach(function (link) {
        link.classList.toggle("active", link.getAttribute("href") === "#" + entry.target.id);
      });
    });
  }, { rootMargin: "-20% 0px -70% 0px" });
  links.forEach(function (link) {
    observer.observe(document.querySelector(link.getAttribute("href")));
  });
}

// ---------- Start ----------

function init() {
  fillCategoryDropdown("category", "-- Select category --");
  fillCategoryDropdown("filter-category", "All categories");
  document.getElementById("date").value = todayString();
  document.getElementById("expense-form").addEventListener("submit", handleSubmit);
  document.getElementById("filter-category").addEventListener("change", renderAll);
  document.getElementById("filter-month").addEventListener("change", renderAll);
  document.getElementById("clear-filters").addEventListener("click", clearFilters);
  document.getElementById("export-csv").addEventListener("click", exportCsv);
  const expensesProvider = function () { return expenses; };
  initBudget(expensesProvider, updateInsightsNotice);
  initInsights(expensesProvider);
  initMenu();
  renderAll();
}

init();
