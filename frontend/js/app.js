// app.js - add expenses (with validation), show them, delete them.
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

// 1500 -> "1,500.00"
function formatMoney(amount) {
  return amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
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

function fillCategoryDropdown() {
  const select = document.getElementById("category");
  const placeholder = new Option("-- Select category --", "");
  select.add(placeholder);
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
  renderTable();
}

// ---------- Table ----------

// Newest first: by date, then by id (id grows with time)
function sortedExpenses() {
  return expenses.slice().sort(function (a, b) {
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

function renderTable() {
  const body = document.getElementById("expense-body");
  body.innerHTML = "";
  sortedExpenses().forEach(function (expense) {
    body.appendChild(makeRow(expense));
  });
  document.getElementById("empty-message").hidden = expenses.length > 0;
}

function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;
  expenses = expenses.filter(function (expense) {
    return expense.id !== id;
  });
  persistExpenses();
  renderTable();
}

// ---------- Start ----------

function init() {
  fillCategoryDropdown();
  document.getElementById("date").value = todayString();
  document.getElementById("expense-form").addEventListener("submit", handleSubmit);
  renderTable();
}

init();
