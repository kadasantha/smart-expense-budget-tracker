// api.js - talks to the Flask backend (POST /analyze) and fills the Insights panel.
// The rest of the app works without the backend. Only this panel needs it.

const API_URL = "http://127.0.0.1:5000";
const REQUEST_TIMEOUT_MS = 8000;

const OFFLINE_MESSAGE =
  "Cannot reach the analysis server, so insights are not available right now. " +
  "To start it, open a terminal in the backend folder and run: python app.py. " +
  "Then press Get Insights again. Everything else in this app still works.";

let getInsightExpenses = function () { return []; }; // replaced by initInsights()
let lastRequestText = null; // the data used for the insights that are on screen

// ---------- Sending the request ----------

// The data sent to the API (the server picks out the expenses of the month)
function buildRequest() {
  const selected = getSelectedMonthAndBudget();
  return { month: selected.month, budget: selected.budget, expenses: getInsightExpenses() };
}

// An error that remembers if the server could not be reached at all
function makeApiError(message, offline) {
  const error = new Error(message);
  error.offline = offline;
  return error;
}

async function postAnalyze(body) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(API_URL + "/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal
    });
  } catch (error) {
    throw makeApiError(OFFLINE_MESSAGE, true); // server off, wrong address, or too slow
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try { data = await response.json(); } catch (error) { /* not JSON */ }

  if (!response.ok) {
    const detail = data && data.error ? data.error : "status " + response.status;
    throw makeApiError("The server could not analyse the data: " + detail, false);
  }
  return data;
}

// ---------- Showing the result ----------

function setInsightsStatus(text, kind) {
  const box = document.getElementById("insights-status");
  box.textContent = text;
  box.className = "insights-status " + kind;
  box.hidden = text === "";
}

function addListItem(listId, text) {
  const item = document.createElement("li");
  item.textContent = text;
  document.getElementById(listId).appendChild(item);
}

function renderForecast(result) {
  const forecast = result.forecast;
  const summary = result.summary;
  document.getElementById("forecast-amount").textContent = "Rs. " + formatMoney(forecast.predicted_month_end);
  document.getElementById("forecast-method").textContent = "Method: " + forecast.method;
  document.getElementById("forecast-days").textContent =
    "Based on " + summary.days_elapsed + " of " + summary.days_in_month + " days";

  const verdict = document.getElementById("forecast-verdict");
  if (forecast.will_exceed_budget === null) {
    verdict.textContent = "No budget set for this month";
    verdict.className = "verdict none";
  } else if (forecast.will_exceed_budget) {
    verdict.textContent = "Likely to exceed your budget";
    verdict.className = "verdict over";
  } else {
    verdict.textContent = "Likely to stay within your budget";
    verdict.className = "verdict ok";
  }
}

function renderHighCategories(names) {
  document.getElementById("high-categories").textContent =
    names.length > 0 ? names.join(", ") : "None. Your spending looks balanced.";
}

function renderAnomalies(anomalies) {
  const list = document.getElementById("anomaly-list");
  list.innerHTML = "";
  if (anomalies.length === 0) addListItem("anomaly-list", "No unusual expenses found.");
  anomalies.forEach(function (item) {
    addListItem("anomaly-list",
      item.date + " | " + item.category + " | Rs. " + formatMoney(item.amount) + " - " + item.reason);
  });
}

function renderRecommendations(recommendations) {
  const list = document.getElementById("recommendation-list");
  list.innerHTML = "";
  recommendations.forEach(function (item) {
    let text = item.message;
    if (item.potential_saving > 0) text += " (Potential saving: Rs. " + formatMoney(item.potential_saving) + ")";
    addListItem("recommendation-list", text);
  });
}

function renderInsights(result) {
  document.getElementById("insights-results").hidden = false; // show first so the chart gets a size
  renderForecast(result);
  renderHighCategories(result.high_spending_categories);
  renderAnomalies(result.anomalies);
  renderRecommendations(result.recommendations);

  const hasShares = result.category_shares.length > 0;
  document.getElementById("shares-box").hidden = !hasShares;
  if (hasShares) drawSharesChart(result.category_shares);
}

// ---------- Button and "outdated" notice ----------

async function handleGetInsights() {
  const body = buildRequest();
  if (!isValidMonth(body.month)) {
    setInsightsStatus("Please choose a month in the Monthly Budget section first.", "error");
    return;
  }

  const button = document.getElementById("get-insights");
  button.disabled = true;
  setInsightsStatus("Analysing your expenses...", "info");
  try {
    const result = await postAnalyze(body);
    lastRequestText = JSON.stringify(body);
    document.getElementById("insights-month").textContent = "Insights for " + body.month;
    renderInsights(result);
    setInsightsStatus("", "info");
  } catch (error) {
    setInsightsStatus(error.message, "error");
  } finally {
    button.disabled = false;
    updateInsightsNotice();
  }
}

// Show a note if the data changed after the insights on screen were made
function updateInsightsNotice() {
  const outdated = lastRequestText !== null && lastRequestText !== JSON.stringify(buildRequest());
  document.getElementById("insights-outdated").hidden = !outdated;
}

// expensesProvider returns the current expenses list
function initInsights(expensesProvider) {
  getInsightExpenses = expensesProvider;
  document.getElementById("get-insights").addEventListener("click", handleGetInsights);
}
