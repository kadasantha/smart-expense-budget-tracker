// budget.js - monthly budget: totals, remaining, % used, progress bar and alerts.
// Loaded before app.js. app.js calls initBudget() once and renderBudget() after changes.

const WARNING_PERCENT = 80; // yellow warning starts here
const MAX_AMOUNT = 100000000; // largest amount accepted for an expense or a budget (also used by app.js)

let budgets = loadBudgets();  // e.g. { "2026-12": 50000 }
let getExpenses = function () { return []; }; // replaced by initBudget()
let onBudgetChange = function () {};          // replaced by initBudget()

// ---------- Helpers ----------

// 1500 -> "1,500.00" (also used by app.js)
function formatMoney(amount) {
  return amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

// Current month as YYYY-MM (local time)
function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function isValidMonth(text) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(text);
}

// Add up the amounts of all expenses in one month (dates look like 2026-12-05)
function totalForMonth(expenses, month) {
  return expenses
    .filter(function (expense) { return expense.date.startsWith(month); })
    .reduce(function (sum, expense) { return sum + expense.amount; }, 0);
}

// Work out remaining money, % used and the alert level.
// level is "none" (no budget), "ok", "warning" (80%+) or "over" (above budget).
function calculateBudgetStatus(spent, budget) {
  if (!budget) {
    return { remaining: null, percent: null, level: "none" };
  }
  const percent = (spent / budget) * 100;
  let level = "ok";
  if (spent > budget) level = "over";
  else if (percent >= WARNING_PERCENT) level = "warning";
  return { remaining: budget - spent, percent: percent, level: level };
}

// ---------- Show on the page ----------

const ALERT_TEXT = {
  none: "No budget set for this month. Enter an amount above and press Save Budget.",
  ok: "You are within your budget. Keep it up!",
  warning: "Warning: you have used 80% or more of your budget.",
  over: "Alert: you are over your budget!"
};

function setText(id, text) {
  document.getElementById(id).textContent = text;
}

function renderBudget() {
  const month = document.getElementById("month").value;
  const budget = budgets[month];
  const spent = isValidMonth(month) ? totalForMonth(getExpenses(), month) : 0;
  const status = calculateBudgetStatus(spent, budget);

  setText("budget-amount", budget ? "Rs. " + formatMoney(budget) : "Not set");
  setText("total-spent", "Rs. " + formatMoney(spent));
  setText("remaining", status.remaining === null ? "-" : "Rs. " + formatMoney(status.remaining));
  setText("percent-used", status.percent === null ? "-" : status.percent.toFixed(1) + "%");

  // Remaining can be negative: show it in red
  document.getElementById("remaining").classList.toggle("negative", status.level === "over");

  // Progress bar never goes past 100% wide
  const bar = document.getElementById("progress-bar");
  bar.style.width = Math.min(status.percent || 0, 100) + "%";
  bar.className = "progress-bar " + status.level;

  const alertBox = document.getElementById("budget-alert");
  alertBox.textContent = ALERT_TEXT[status.level];
  alertBox.className = "budget-alert " + status.level;
}

// ---------- Saving a budget ----------

function handleBudgetSave(event) {
  event.preventDefault();
  const month = document.getElementById("month").value;
  const input = document.getElementById("budget-input");
  const value = Number(input.value);
  const error = document.getElementById("budget-error");

  if (!isValidMonth(month)) {
    error.textContent = "Please choose a month first.";
    return;
  }
  if (input.value.trim() === "" || isNaN(value) || value <= 0) {
    error.textContent = "Enter a budget greater than 0.";
    return;
  }
  if (value > MAX_AMOUNT) {
    error.textContent = "Budget is too large (maximum Rs. " + formatMoney(MAX_AMOUNT) + ").";
    return;
  }
  error.textContent = "";
  budgets[month] = value;
  document.getElementById("storage-warning").hidden = saveBudgets(budgets);
  renderBudget();
  onBudgetChange();
}

// Put the saved budget of the chosen month into the input box
function showBudgetInInput() {
  const month = document.getElementById("month").value;
  document.getElementById("budget-input").value = budgets[month] || "";
  document.getElementById("budget-error").textContent = "";
}

function handleMonthChange() {
  showBudgetInInput();
  renderBudget();
  onBudgetChange();
}

// The month chosen in the budget section and its budget (null if not set)
function getSelectedMonthAndBudget() {
  const month = document.getElementById("month").value;
  return { month: month, budget: budgets[month] || null };
}

// expensesProvider returns the current expenses list.
// changeCallback is called when the month or a budget changes.
function initBudget(expensesProvider, changeCallback) {
  getExpenses = expensesProvider;
  onBudgetChange = changeCallback;
  document.getElementById("month").value = currentMonth();
  document.getElementById("month").addEventListener("change", handleMonthChange);
  document.getElementById("budget-form").addEventListener("submit", handleBudgetSave);
  showBudgetInInput();
  renderBudget();
}
