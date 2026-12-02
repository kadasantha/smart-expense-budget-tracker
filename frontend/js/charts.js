// charts.js - two Chart.js charts: spending by category (pie) and by month (bar).
// Chart.js is loaded from a CDN in index.html. If it fails to load (offline),
// the rest of the app still works and a message is shown instead.

// One fixed colour per category so a category always has the same colour
const CATEGORY_COLORS = {
  Food: "#e11d48",
  Transport: "#2563eb",
  Bills: "#7c3aed",
  Shopping: "#ea580c",
  Health: "#16a34a",
  Education: "#0891b2",
  Entertainment: "#c026d3",
  Other: "#6b7280"
};

let categoryChart = null;
let monthChart = null;

// Add up amounts grouped by a key. Example: { Food: 3000, Bills: 5000 }
function sumBy(list, getKey) {
  const totals = {};
  list.forEach(function (expense) {
    const key = getKey(expense);
    totals[key] = (totals[key] || 0) + expense.amount;
  });
  return totals;
}

// Tooltip text like "Food: Rs. 3,000.00"
function moneyTooltip(context) {
  const value = context.parsed.y !== undefined ? context.parsed.y : context.parsed;
  return context.label + ": Rs. " + formatMoney(value);
}

// Create the chart the first time, then only swap its data
function drawChart(existing, canvasId, config) {
  if (existing) {
    existing.data = config.data;
    existing.update();
    return existing;
  }
  return new Chart(document.getElementById(canvasId), config);
}

function drawCategoryChart(list) {
  const totals = sumBy(list, function (expense) { return expense.category; });
  const labels = Object.keys(totals);
  categoryChart = drawChart(categoryChart, "category-chart", {
    type: "pie",
    data: {
      labels: labels,
      datasets: [{
        data: labels.map(function (name) { return totals[name]; }),
        backgroundColor: labels.map(function (name) { return CATEGORY_COLORS[name]; })
      }]
    },
    options: {
      plugins: {
        legend: { position: "bottom", labels: { font: { size: 14 } } },
        tooltip: { callbacks: { label: moneyTooltip } }
      }
    }
  });
}

function drawMonthChart(list) {
  const totals = sumBy(list, function (expense) { return expense.date.slice(0, 7); });
  const labels = Object.keys(totals).sort(); // YYYY-MM sorts correctly as text
  monthChart = drawChart(monthChart, "month-chart", {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: "Total spent (Rs.)",
        data: labels.map(function (month) { return totals[month]; }),
        backgroundColor: "#1d4ed8"
      }]
    },
    options: {
      scales: { y: { beginAtZero: true } },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: moneyTooltip } }
      }
    }
  });
}

// Insights panel: horizontal bar chart of each category's share (%) of the month's spending.
// shares comes from the API: [{ category, amount, percent }]
let sharesChart = null;

function drawSharesChart(shares) {
  if (typeof Chart === "undefined") return;
  sharesChart = drawChart(sharesChart, "shares-chart", {
    type: "bar",
    data: {
      labels: shares.map(function (share) { return share.category; }),
      datasets: [{
        data: shares.map(function (share) { return share.percent; }),
        backgroundColor: shares.map(function (share) { return CATEGORY_COLORS[share.category]; })
      }]
    },
    options: {
      indexAxis: "y",
      scales: { x: { beginAtZero: true, title: { display: true, text: "% of spending" } } },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (context) {
              const share = shares[context.dataIndex];
              return share.percent + "% (Rs. " + formatMoney(share.amount) + ")";
            }
          }
        }
      }
    }
  });
}

// categoryList: expenses after both filters. monthList: expenses after the category filter only.
function renderCharts(categoryList, monthList) {
  const hasChartLib = typeof Chart !== "undefined";
  const hasData = categoryList.length > 0;

  document.getElementById("chart-message").hidden = hasChartLib && hasData;
  document.getElementById("chart-message").textContent = hasChartLib
    ? "No data to show in the charts."
    : "Charts could not load (Chart.js needs an internet connection).";
  document.getElementById("chart-area").hidden = !(hasChartLib && hasData);

  if (!hasChartLib || !hasData) return;
  drawCategoryChart(categoryList);
  drawMonthChart(monthList);
}
