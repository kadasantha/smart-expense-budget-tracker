// storage.js - save and load data in the browser's localStorage.
// Every call is wrapped in try/catch because localStorage can fail
// (storage full, private mode, or broken saved data).

const EXPENSES_KEY = "set_expenses";

// Read the saved expenses. Returns an empty list if nothing is saved or data is broken.
function loadExpenses() {
  try {
    const saved = JSON.parse(localStorage.getItem(EXPENSES_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Could not load expenses:", error);
    return [];
  }
}

const BUDGETS_KEY = "set_budgets";

// Read saved budgets: an object like { "2026-12": 50000 }
function loadBudgets() {
  try {
    const saved = JSON.parse(localStorage.getItem(BUDGETS_KEY));
    const isObject = saved !== null && typeof saved === "object" && !Array.isArray(saved);
    return isObject ? saved : {};
  } catch (error) {
    console.error("Could not load budgets:", error);
    return {};
  }
}

// Save the budgets object. Returns true if it worked, false if it failed.
function saveBudgets(budgets) {
  try {
    localStorage.setItem(BUDGETS_KEY, JSON.stringify(budgets));
    return true;
  } catch (error) {
    console.error("Could not save budgets:", error);
    return false;
  }
}

// Save the expenses list. Returns true if it worked, false if it failed.
function saveExpenses(expenses) {
  try {
    localStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
    return true;
  } catch (error) {
    console.error("Could not save expenses:", error);
    return false;
  }
}
