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
