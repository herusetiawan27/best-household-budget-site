/* HomeLedger seed data — the Hartono family, November 2026 (USD).
   All data lives in localStorage under the key below; the seed loads only
   on first run (or after "Reset sample data"). */

(function () {
  'use strict';

  var KEY = 'homeledger-v1';

  var CATEGORIES = [
    'Groceries', 'Housing', 'Utilities', 'Transport', 'Dining out',
    'Health', 'Kids & school', 'Entertainment', 'Shopping', 'Other'
  ];

  function seed() {
    return {
      month: 'November 2026',
      income: [
        { id: 'inc1', date: '2026-11-01', description: 'Salary — Daniel Hartono', amount: 5400 },
        { id: 'inc2', date: '2026-11-07', description: 'Freelance design — Maya Hartono', amount: 950 },
        { id: 'inc3', date: '2026-11-14', description: 'Cashback — grocery card', amount: 86 },
        { id: 'inc4', date: '2026-11-20', description: 'Sold old bike', amount: 140 }
      ],
      budgets: {
        'Groceries': 700, 'Housing': 1450, 'Utilities': 260, 'Transport': 320,
        'Dining out': 280, 'Health': 380, 'Kids & school': 520,
        'Entertainment': 180, 'Shopping': 300, 'Other': 200
      },
      transactions: [
        { id: 't01', date: '2026-11-01', description: 'Monthly rent', category: 'Housing', type: 'expense', amount: 1450 },
        { id: 't02', date: '2026-11-02', description: 'Weekly groceries — FreshMart', category: 'Groceries', type: 'expense', amount: 148.20 },
        { id: 't03', date: '2026-11-03', description: 'Electricity bill', category: 'Utilities', type: 'expense', amount: 132.40 },
        { id: 't04', date: '2026-11-04', description: 'Fuel — Shell', category: 'Transport', type: 'expense', amount: 52.00 },
        { id: 't05', date: '2026-11-05', description: 'Health insurance premium', category: 'Health', type: 'expense', amount: 310.00 },
        { id: 't06', date: '2026-11-06', description: 'School lunch fees — Sofia', category: 'Kids & school', type: 'expense', amount: 120.00 },
        { id: 't07', date: '2026-11-07', description: 'Dinner — Warung Sari', category: 'Dining out', type: 'expense', amount: 46.50 },
        { id: 't08', date: '2026-11-08', description: 'Weekly groceries — FreshMart', category: 'Groceries', type: 'expense', amount: 162.75 },
        { id: 't09', date: '2026-11-09', description: 'Bus passes — family', category: 'Transport', type: 'expense', amount: 64.00 },
        { id: 't10', date: '2026-11-10', description: 'School fees — term 2', category: 'Kids & school', type: 'expense', amount: 300.00 },
        { id: 't11', date: '2026-11-11', description: 'Pharmacy — vitamins & cold medicine', category: 'Health', type: 'expense', amount: 38.90 },
        { id: 't12', date: '2026-11-12', description: 'Cinema — family movie night', category: 'Entertainment', type: 'expense', amount: 42.00 },
        { id: 't13', date: '2026-11-13', description: 'Internet bill', category: 'Utilities', type: 'expense', amount: 79.00 },
        { id: 't14', date: '2026-11-14', description: 'Weekly groceries — FreshMart', category: 'Groceries', type: 'expense', amount: 139.60 },
        { id: 't15', date: '2026-11-15', description: 'New shoes — Leo', category: 'Shopping', type: 'expense', amount: 58.00 },
        { id: 't16', date: '2026-11-16', description: 'Lunch out — office day', category: 'Dining out', type: 'expense', amount: 18.75 },
        { id: 't17', date: '2026-11-17', description: 'Water bill', category: 'Utilities', type: 'expense', amount: 48.30 },
        { id: 't18', date: '2026-11-18', description: 'Fuel — Shell', category: 'Transport', type: 'expense', amount: 47.50 },
        { id: 't19', date: '2026-11-19', description: 'Birthday gift — grandma', category: 'Shopping', type: 'expense', amount: 64.99 },
        { id: 't20', date: '2026-11-20', description: 'Dinner — pizza night', category: 'Dining out', type: 'expense', amount: 34.20 },
        { id: 't21', date: '2026-11-21', description: 'Weekly groceries — FreshMart', category: 'Groceries', type: 'expense', amount: 171.40 },
        { id: 't22', date: '2026-11-22', description: 'Streaming — Netflix', category: 'Entertainment', type: 'expense', amount: 15.49 },
        { id: 't23', date: '2026-11-23', description: 'School supplies — art kit', category: 'Kids & school', type: 'expense', amount: 42.50 },
        { id: 't24', date: '2026-11-24', description: 'Dentist check-up — Sofia', category: 'Health', type: 'expense', amount: 65.00 },
        { id: 't25', date: '2026-11-25', description: 'Groceries — top-up market run', category: 'Groceries', type: 'expense', amount: 58.90 },
        { id: 't26', date: '2026-11-26', description: 'Dinner — ramen with friends', category: 'Dining out', type: 'expense', amount: 52.80 },
        { id: 't27', date: '2026-11-26', description: 'Ride-hailing — airport run', category: 'Transport', type: 'expense', amount: 21.40 }
      ],
      bills: [
        { id: 'b01', name: 'Rent', category: 'Housing', amount: 1450, dueDay: 1, paid: true },
        { id: 'b02', name: 'Electricity', category: 'Utilities', amount: 132.40, dueDay: 12, paid: true },
        { id: 'b03', name: 'Water', category: 'Utilities', amount: 48.30, dueDay: 15, paid: true },
        { id: 'b04', name: 'Internet', category: 'Utilities', amount: 79, dueDay: 18, paid: false },
        { id: 'b05', name: 'Phone plan', category: 'Utilities', amount: 65, dueDay: 20, paid: false },
        { id: 'b06', name: 'Health insurance', category: 'Health', amount: 310, dueDay: 5, paid: true },
        { id: 'b07', name: 'School fees', category: 'Kids & school', amount: 420, dueDay: 10, paid: true },
        { id: 'b08', name: 'Car insurance', category: 'Transport', amount: 128, dueDay: 28, paid: false },
        { id: 'b09', name: 'Netflix', category: 'Entertainment', amount: 15.49, dueDay: 22, paid: false },
        { id: 'b10', name: 'Gym membership', category: 'Health', amount: 35, dueDay: 25, paid: false }
      ],
      goals: [
        { id: 'g01', name: 'Emergency fund', target: 10000, saved: 6250, note: '6 months of essentials' },
        { id: 'g02', name: 'Family holiday — Bali', target: 3500, saved: 1480, note: 'Flights + stay, June 2027' },
        { id: 'g03', name: 'New laptop — Maya', target: 1400, saved: 620, note: 'For freelance design work' },
        { id: 'g04', name: 'Home repairs', target: 2500, saved: 890, note: 'Roof + kitchen tap' }
      ],
      /* Last 6 months (Jun–Nov 2026) for the Reports income-vs-spending chart. */
      history: [
        { month: 'Jun', income: 6150, spent: 4380 },
        { month: 'Jul', income: 6420, spent: 4710 },
        { month: 'Aug', income: 6300, spent: 4520 },
        { month: 'Sep', income: 6580, spent: 4290 },
        { month: 'Oct', income: 6470, spent: 4610 },
        { month: 'Nov', income: null, spent: null } /* filled in live from this month's data */
      ]
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.transactions && parsed.budgets) return parsed;
      }
    } catch (e) { /* corrupted storage: fall through to seed */ }
    var fresh = seed();
    save(fresh);
    return fresh;
  }

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked */ }
  }

  function reset() {
    var fresh = seed();
    save(fresh);
    return fresh;
  }

  window.HomeLedger = {
    KEY: KEY,
    CATEGORIES: CATEGORIES,
    load: load,
    save: save,
    reset: reset,
    seed: seed
  };
})();
