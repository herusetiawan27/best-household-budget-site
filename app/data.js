/* HomeLedger seed data v2 — the Hartono family, June–November 2026 (USD).
   All data lives in localStorage under the key below; the seed loads only
   on first run (or after "Reset sample data").

   One ledger of transactions across six months. Every transaction belongs
   to an account and moves that account's balance:
     balance = opening (1 June 2026) + income − expenses − transfers.
   Goal contributions are 'transfer' transactions: they leave an account
   but are not spending, so reports ignore them.

   June–October are generated from monthly templates with a fixed-seed
   jitter, so the figures are stable on every load. November is written
   out in full — it is the month the family is living in now. */

(function () {
  'use strict';

  var KEY = 'homeledger-v2';

  var CATEGORIES = [
    'Groceries', 'Housing', 'Utilities', 'Transport', 'Dining out',
    'Health', 'Kids & school', 'Entertainment', 'Shopping', 'Other'
  ];

  var MONTHS = [
    { key: '2026-06', label: 'June 2026', short: 'Jun' },
    { key: '2026-07', label: 'July 2026', short: 'Jul' },
    { key: '2026-08', label: 'August 2026', short: 'Aug' },
    { key: '2026-09', label: 'September 2026', short: 'Sep' },
    { key: '2026-10', label: 'October 2026', short: 'Oct' },
    { key: '2026-11', label: 'November 2026', short: 'Nov' }
  ];
  var CURRENT_MONTH = '2026-11';
  /* "Today" inside the sample month: 26 November 2026, a 30-day month. */
  var TODAY = { date: '2026-11-26', day: 26, daysInMonth: 30 };

  /* Deterministic jitter so generated months never change between loads. */
  function mulberry(seedNum) {
    return function () {
      seedNum |= 0; seedNum = seedNum + 0x6D2B79F5 | 0;
      var t = Math.imul(seedNum ^ seedNum >>> 15, 1 | seedNum);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function cents(n) { return Math.round(n * 100) / 100; }

  /* One generated month (June–October) from the family's usual pattern. */
  function generatedMonth(mi) {
    var mk = MONTHS[mi].key;
    var rnd = mulberry(4200 + mi * 131);
    var out = [];
    var n = 0;
    function T(day, desc, cat, type, amount, account, recurring) {
      n += 1;
      out.push({
        id: 't' + mk.slice(5) + '-' + n,
        date: mk + '-' + (day < 10 ? '0' : '') + day,
        description: desc, category: cat, type: type,
        amount: cents(amount), account: account, recurring: !!recurring
      });
    }
    function j(base, spread) { return base * (1 + (rnd() * 2 - 1) * spread); }

    /* Income */
    T(1, 'Salary — Daniel Hartono', 'Income', 'income', 5400, 'bank', true);
    T(8, 'Freelance design — Maya Hartono', 'Income', 'income', j([760, 1080, 690, 940, 1150][mi], 0.06), 'bank');
    if (mi === 2) T(19, 'Sold old stroller', 'Income', 'income', 85, 'cash');
    if (mi === 4) T(14, 'Cashback — grocery card', 'Income', 'income', 64, 'ewallet');

    /* Wallet top-ups: salary lands in the bank, so cash and the e-wallet
       are refilled from it each month (type 'move': money changes account,
       it is not income or spending). */
    out.push({ id: 'mv' + mk.slice(5) + '-e', date: mk + '-02', description: 'Top up OVO e-wallet from Bank BCA', category: 'Account transfer', type: 'move', amount: 750, account: 'bank', toAccount: 'ewallet', recurring: true });
    out.push({ id: 'mv' + mk.slice(5) + '-c', date: mk + '-02', description: 'Cash top-up from Bank BCA', category: 'Account transfer', type: 'move', amount: 480, account: 'bank', toAccount: 'cash', recurring: true });

    /* Fixed and near-fixed outgoings */
    T(1, 'Monthly rent', 'Housing', 'expense', 1450, 'bank', true);
    T(3, 'Electricity bill', 'Utilities', 'expense', j(124 + mi * 3, 0.07), 'bank');
    T(5, 'Health insurance premium', 'Health', 'expense', 310, 'bank', true);
    T(6, 'School lunch fees — Sofia', 'Kids & school', 'expense', 120, 'ewallet', true);
    T(9, 'Bus passes — family', 'Transport', 'expense', 64, 'ewallet', true);
    T(10, 'School fees — term', 'Kids & school', 'expense', mi === 3 ? 420 : 300, 'bank');
    T(13, 'Internet bill', 'Utilities', 'expense', 79, 'bank', true);
    T(14, 'Swimming lessons — Leo', 'Kids & school', 'expense', 85, 'ewallet', true);
    T(17, 'Water bill', 'Utilities', 'expense', j(48, 0.06), 'bank');
    T(20, 'Phone plan', 'Utilities', 'expense', 65, 'ewallet', true);
    T(22, 'Streaming — Netflix', 'Entertainment', 'expense', 15.49, 'ewallet', true);

    /* Weekly and everyday spending */
    var gAccts = ['ewallet', 'cash', 'bank', 'ewallet'];
    [2, 9, 16, 23].forEach(function (day, i) {
      T(day, 'Weekly groceries — FreshMart', 'Groceries', 'expense', j(158, 0.09), gAccts[i]);
    });
    T(27, 'Groceries — top-up market run', 'Groceries', 'expense', j(56, 0.1), 'cash');
    T(4, 'Fuel — Shell', 'Transport', 'expense', j(51, 0.06), 'cash');
    T(19, 'Fuel — Shell', 'Transport', 'expense', j(49, 0.06), 'cash');
    T(7, 'Dinner — Warung Sari', 'Dining out', 'expense', j(46, 0.08), 'cash');
    T(15, 'Lunch out — office day', 'Dining out', 'expense', j(19, 0.08), 'cash');
    T(25, 'Dinner — pizza night', 'Dining out', 'expense', j(35, 0.08), 'ewallet');
    if (mi !== 3) T(21, 'Date night — sate & grill', 'Dining out', 'expense', j(64, 0.08), 'cash');

    /* Rotating extras, different each month */
    if (mi !== 1) T(11, 'Pharmacy — vitamins & cold medicine', 'Health', 'expense', j(37, 0.1), 'cash');
    if (mi === 1 || mi === 4) T(12, 'Cinema — family movie night', 'Entertainment', 'expense', 42, 'ewallet');
    if (mi === 2 || mi === 4) T(23, 'School supplies — art kit', 'Kids & school', 'expense', j(43, 0.08), 'ewallet');
    var shopDesc = ['Household bits — IKEA run', 'New shoes — Leo', 'Clothes — school uniforms', 'Kitchen gear — blender', 'Books & games for the kids'][mi];
    T(16, shopDesc, 'Shopping', 'expense', j(72, 0.15), 'bank');
    if (mi === 0 || mi === 3) T(28, 'Ride-hailing — airport run', 'Other', 'expense', 21.40, 'ewallet');
    if (mi === 1) T(18, 'Birthday gift — grandma', 'Shopping', 'expense', 64.99, 'bank');
    if (mi === 3) T(24, 'Dentist check-up — Sofia', 'Health', 'expense', 65, 'bank');
    return out;
  }

  /* November 2026, written out in full (the current month). */
  function november() {
    function T(id, date, desc, cat, type, amount, account, recurring) {
      return { id: id, date: date, description: desc, category: cat, type: type, amount: amount, account: account, recurring: !!recurring };
    }
    return [
      T('inc1', '2026-11-01', 'Salary — Daniel Hartono', 'Income', 'income', 5400, 'bank', true),
      T('inc2', '2026-11-07', 'Freelance design — Maya Hartono', 'Income', 'income', 950, 'bank'),
      T('inc3', '2026-11-14', 'Cashback — grocery card', 'Income', 'income', 86, 'ewallet'),
      T('inc4', '2026-11-20', 'Sold old bike', 'Income', 'income', 140, 'cash'),
      { id: 'mv11-e', date: '2026-11-02', description: 'Top up OVO e-wallet from Bank BCA', category: 'Account transfer', type: 'move', amount: 750, account: 'bank', toAccount: 'ewallet', recurring: true },
      { id: 'mv11-c', date: '2026-11-02', description: 'Cash top-up from Bank BCA', category: 'Account transfer', type: 'move', amount: 480, account: 'bank', toAccount: 'cash', recurring: true },
      T('t01', '2026-11-01', 'Monthly rent', 'Housing', 'expense', 1450, 'bank', true),
      T('t02', '2026-11-02', 'Weekly groceries — FreshMart', 'Groceries', 'expense', 148.20, 'ewallet'),
      T('t03', '2026-11-03', 'Electricity bill', 'Utilities', 'expense', 132.40, 'bank'),
      T('t04', '2026-11-04', 'Fuel — Shell', 'Transport', 'expense', 52.00, 'cash'),
      T('t05', '2026-11-05', 'Health insurance premium', 'Health', 'expense', 310.00, 'bank', true),
      T('t06', '2026-11-06', 'School lunch fees — Sofia', 'Kids & school', 'expense', 120.00, 'ewallet', true),
      T('t07', '2026-11-07', 'Dinner — Warung Sari', 'Dining out', 'expense', 46.50, 'cash'),
      T('t08', '2026-11-08', 'Weekly groceries — FreshMart', 'Groceries', 'expense', 162.75, 'cash'),
      T('t09', '2026-11-09', 'Bus passes — family', 'Transport', 'expense', 64.00, 'ewallet', true),
      T('t10', '2026-11-10', 'School fees — term 2', 'Kids & school', 'expense', 300.00, 'bank'),
      T('t11', '2026-11-11', 'Pharmacy — vitamins & cold medicine', 'Health', 'expense', 38.90, 'cash'),
      T('t12', '2026-11-12', 'Cinema — family movie night', 'Entertainment', 'expense', 42.00, 'ewallet'),
      T('t13', '2026-11-13', 'Internet bill', 'Utilities', 'expense', 79.00, 'bank', true),
      T('t14', '2026-11-14', 'Weekly groceries — FreshMart', 'Groceries', 'expense', 139.60, 'ewallet'),
      T('t15', '2026-11-15', 'New shoes — Leo', 'Shopping', 'expense', 58.00, 'bank'),
      T('t16', '2026-11-16', 'Lunch out — office day', 'Dining out', 'expense', 18.75, 'cash'),
      T('t17', '2026-11-17', 'Water bill', 'Utilities', 'expense', 48.30, 'bank'),
      T('t18', '2026-11-18', 'Fuel — Shell', 'Transport', 'expense', 47.50, 'cash'),
      T('t19', '2026-11-19', 'Birthday gift — grandma', 'Shopping', 'expense', 64.99, 'bank'),
      T('t20', '2026-11-20', 'Dinner — pizza night', 'Dining out', 'expense', 34.20, 'ewallet'),
      T('t21', '2026-11-21', 'Weekly groceries — FreshMart', 'Groceries', 'expense', 171.40, 'bank'),
      T('t22', '2026-11-22', 'Streaming — Netflix', 'Entertainment', 'expense', 15.49, 'ewallet', true),
      T('t23', '2026-11-23', 'School supplies — art kit', 'Kids & school', 'expense', 42.50, 'ewallet'),
      T('t24', '2026-11-24', 'Dentist check-up — Sofia', 'Health', 'expense', 65.00, 'bank'),
      T('t25', '2026-11-25', 'Groceries — top-up market run', 'Groceries', 'expense', 58.90, 'cash'),
      T('t26', '2026-11-26', 'Dinner — ramen with friends', 'Dining out', 'expense', 52.80, 'cash'),
      T('t27', '2026-11-26', 'Ride-hailing — airport run', 'Other', 'expense', 21.40, 'ewallet')
    ];
  }

  function seed() {
    var transactions = [];
    for (var mi = 0; mi < 5; mi++) transactions = transactions.concat(generatedMonth(mi));
    transactions = transactions.concat(november());
    return {
      version: 2,
      accounts: [
        { id: 'bank', name: 'Bank BCA', kind: 'Bank account · ····4821', opening: 5240.30 },
        { id: 'cash', name: 'Cash wallet', kind: 'Cash on hand', opening: 285.00 },
        { id: 'ewallet', name: 'OVO e-wallet', kind: 'E-wallet', opening: 362.45 }
      ],
      budgets: {
        'Groceries': 700, 'Housing': 1450, 'Utilities': 260, 'Transport': 320,
        'Dining out': 280, 'Health': 380, 'Kids & school': 520,
        'Entertainment': 180, 'Shopping': 300, 'Other': 200
      },
      transactions: transactions,
      bills: [
        { id: 'b01', name: 'Rent', category: 'Housing', amount: 1450, dueDay: 1, accountId: 'bank', payment: { date: '2026-11-01', accountId: 'bank' } },
        { id: 'b02', name: 'Electricity', category: 'Utilities', amount: 132.40, dueDay: 12, accountId: 'bank', payment: { date: '2026-11-03', accountId: 'bank' } },
        { id: 'b03', name: 'Water', category: 'Utilities', amount: 48.30, dueDay: 15, accountId: 'bank', payment: { date: '2026-11-15', accountId: 'bank' } },
        { id: 'b04', name: 'Internet', category: 'Utilities', amount: 79, dueDay: 18, accountId: 'bank', payment: null },
        { id: 'b05', name: 'Phone plan', category: 'Utilities', amount: 65, dueDay: 20, accountId: 'ewallet', payment: null },
        { id: 'b06', name: 'Health insurance', category: 'Health', amount: 310, dueDay: 5, accountId: 'bank', payment: { date: '2026-11-05', accountId: 'bank' } },
        { id: 'b07', name: 'School fees', category: 'Kids & school', amount: 420, dueDay: 10, accountId: 'bank', payment: { date: '2026-11-10', accountId: 'bank' } },
        { id: 'b08', name: 'Car insurance', category: 'Transport', amount: 128, dueDay: 28, accountId: 'bank', payment: null },
        { id: 'b09', name: 'Netflix', category: 'Entertainment', amount: 15.49, dueDay: 22, accountId: 'ewallet', payment: null },
        { id: 'b10', name: 'Gym membership', category: 'Health', amount: 35, dueDay: 25, accountId: 'bank', payment: null }
      ],
      goals: [
        { id: 'g01', name: 'Emergency fund', target: 10000, saved: 6250, monthly: 250, note: '6 months of essentials' },
        { id: 'g02', name: 'Family holiday — Bali', target: 3500, saved: 1480, monthly: 150, note: 'Flights + stay, June 2027' },
        { id: 'g03', name: 'New laptop — Maya', target: 1400, saved: 620, monthly: 100, note: 'For freelance design work' },
        { id: 'g04', name: 'Home repairs', target: 2500, saved: 890, monthly: 75, note: 'Roof + kitchen tap' }
      ]
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.transactions && parsed.budgets && parsed.accounts) return parsed;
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
    MONTHS: MONTHS,
    CURRENT_MONTH: CURRENT_MONTH,
    TODAY: TODAY,
    load: load,
    save: save,
    reset: reset,
    seed: seed
  };
})();
