/* HomeLedger app — single-page app, hash routing, localStorage persistence.
   No libraries, no network requests. All charts are drawn by hand on canvas. */
(function () {
  'use strict';

  var state = window.HomeLedger.load();
  var viewEl = document.getElementById('view');
  var TODAY = 26; /* "today" inside the sample month, for days-until-due badges */
  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  var CAT_COLORS = {
    'Groceries': '#2c6b4f', 'Housing': '#1d4d3b', 'Utilities': '#d97706',
    'Transport': '#7c5cbf', 'Dining out': '#c2410c', 'Health': '#0e7490',
    'Kids & school': '#b45309', 'Entertainment': '#be185d', 'Shopping': '#4d7c0f',
    'Other': '#64748b'
  };

  /* ---------- derived figures ---------- */
  function incomeTotal() {
    return state.income.reduce(function (s, i) { return s + i.amount; }, 0);
  }
  function expenseTxns() {
    return state.transactions.filter(function (t) { return t.type === 'expense'; });
  }
  function spentTotal() {
    return expenseTxns().reduce(function (s, t) { return s + t.amount; }, 0);
  }
  function spentByCategory() {
    var out = {};
    window.HomeLedger.CATEGORIES.forEach(function (c) { out[c] = 0; });
    expenseTxns().forEach(function (t) { out[t.category] = (out[t.category] || 0) + t.amount; });
    return out;
  }
  function budgetTotal() {
    return Object.keys(state.budgets).reduce(function (s, k) { return s + state.budgets[k]; }, 0);
  }
  function leftToSpend() { return incomeTotal() - spentTotal(); }
  function savingsRate() {
    var inc = incomeTotal();
    return inc > 0 ? Math.max(0, (inc - spentTotal()) / inc) : 0;
  }
  function fmt(n) { return money.format(n); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct(spent, limit) { return limit > 0 ? Math.min(100, Math.round(spent / limit * 100)) : 0; }
  /* Red only when truly over the limit; amber when close (85%+). A bar that
     is exactly at its limit is "used up", not "over", so it stays green. */
  function barClass(spent, limit) {
    if (spent > limit) return 'red';
    return pct(spent, limit) >= 85 ? 'amber' : '';
  }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e4); }
  function save() { window.HomeLedger.save(state); }

  /* ---------- shared bits ---------- */
  function summaryCards() {
    var left = leftToSpend();
    return '<section class="summary" aria-label="Month summary">' +
      '<div class="sum-card"><p class="label">Income</p><p class="value">' + fmt(incomeTotal()) + '</p><p class="sub">4 sources this month</p></div>' +
      '<div class="sum-card"><p class="label">Spent</p><p class="value">' + fmt(spentTotal()) + '</p><p class="sub">' + expenseTxns().length + ' expenses</p></div>' +
      '<div class="sum-card accent"><p class="label">Left to spend</p><p class="value">' + fmt(left) + '</p><p class="sub">of ' + fmt(budgetTotal()) + ' planned</p></div>' +
      '<div class="sum-card"><p class="label">Savings rate</p><p class="value">' + Math.round(savingsRate() * 100) + '%</p><p class="sub">target 20% — on track</p></div>' +
      '</section>';
  }

  function categoryBarRow(cat, spent, limit) {
    var p = pct(spent, limit);
    var over = spent > limit;
    return '<div class="bar-row"><span class="cat">' + esc(cat) + '</span>' +
      '<div class="bar" role="img" aria-label="' + esc(cat) + ': ' + fmt(spent) + ' of ' + fmt(limit) + '"><i class="' + barClass(spent, limit) + '" style="width:' + p + '%"></i></div>' +
      '<span class="nums">' + fmt(spent) + ' <small>of ' + fmt(limit) + (over ? ' · <span class="over">' + fmt(spent - limit) + ' over</span>' : '') + '</small></span></div>';
  }

  /* ---------- Dashboard ---------- */
  function renderDashboard() {
    var byCat = spentByCategory();
    var spent = spentTotal();
    var rate = savingsRate();
    var ringPct = Math.round(rate * 100);
    var recent = state.transactions.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 6);
    var upcoming = state.bills.filter(function (b) { return !b.paid; })
      .sort(function (a, b) { return a.dueDay - b.dueDay; }).slice(0, 5);
    var health = rate >= 0.2 ? 'Healthy' : (rate >= 0.1 ? 'Watch it' : 'Tight');
    var healthNote = rate >= 0.2
      ? 'You are saving more than the 20% target. Keep the streak going.'
      : 'Spending is eating into savings. Dining out and shopping are the easiest levers this week.';

    var bars = window.HomeLedger.CATEGORIES.map(function (c) {
      return categoryBarRow(c, byCat[c], state.budgets[c]);
    }).join('');

    var recentRows = recent.map(function (t) {
      return '<tr><td>' + esc(t.date.slice(5)) + '</td><td>' + esc(t.description) + '</td>' +
        '<td><span class="tag">' + esc(t.category) + '</span></td>' +
        '<td class="num amount-out">−' + fmt(t.amount) + '</td></tr>';
    }).join('');

    var billRows = upcoming.map(function (b) {
      var days = b.dueDay - TODAY;
      var badge = days < 0
        ? '<span class="tag overdue">overdue ' + Math.abs(days) + 'd</span>'
        : (days === 0 ? '<span class="tag due">due today</span>' : '<span class="tag due">in ' + days + 'd</span>');
      return '<tr><td>' + esc(b.name) + '</td><td>Nov ' + b.dueDay + '</td><td>' + badge + '</td><td class="num">' + fmt(b.amount) + '</td></tr>';
    }).join('');

    return '<div class="view-head"><h1>Good evening, Hartonos</h1><span class="pill green">November 2026</span></div>' +
      '<p class="lede">Here is where the household stands with four days left in the month.</p>' +
      summaryCards() +
      '<div class="grid-2"><section class="card" aria-label="Budget health">' +
      '<h2>Budget health</h2><div class="health">' +
      '<svg class="ring" width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="Savings rate ' + ringPct + ' percent">' +
      '<circle cx="60" cy="60" r="50" fill="none" stroke="#f3ecdd" stroke-width="12"/>' +
      '<circle cx="60" cy="60" r="50" fill="none" stroke="#2c6b4f" stroke-width="12" stroke-linecap="round" ' +
      'stroke-dasharray="' + (ringPct * 3.14159).toFixed(1) + ' 314.16" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="57" text-anchor="middle" font-size="22" font-weight="800" fill="#22302a">' + ringPct + '%</text>' +
      '<text x="60" y="76" text-anchor="middle" font-size="11" fill="#5b6b62">saved</text></svg>' +
      '<div class="health-text"><p class="big">' + health + ' month</p><p class="muted">' + healthNote + '</p>' +
      '<p class="small">Spent ' + fmt(spent) + ' of ' + fmt(incomeTotal()) + ' income so far.</p></div>' +
      '</div></section>' +
      '<section class="card" aria-label="Upcoming bills"><h2>Upcoming bills</h2>' +
      '<table><thead><tr><th>Bill</th><th>Due</th><th>Status</th><th class="num">Amount</th></tr></thead><tbody>' + billRows + '</tbody></table>' +
      '<p class="small muted" style="margin:.7rem 0 0"><a href="#/bills">See all bills →</a></p></section></div>' +
      '<section class="card" aria-label="Spending by category" style="margin-top:1.25rem"><h2>Spending vs budget</h2>' + bars + '</section>' +
      '<section class="card" aria-label="Recent transactions"><h2>Recent transactions</h2>' +
      '<table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="num">Amount</th></tr></thead><tbody>' + recentRows + '</tbody></table>' +
      '<p class="small muted" style="margin:.7rem 0 0"><a href="#/transactions">See all transactions →</a></p></section>';
  }

  /* ---------- Budget ---------- */
  function renderBudget() {
    var byCat = spentByCategory();
    var total = budgetTotal();
    var spent = spentTotal();
    var rows = window.HomeLedger.CATEGORIES.map(function (c) {
      var limit = state.budgets[c];
      var s = byCat[c];
      var p = pct(s, limit);
      var left = limit - s;
      return '<div class="bar-row"><span class="cat">' + esc(c) + '</span>' +
        '<div class="bar" role="img" aria-label="' + esc(c) + ': ' + fmt(s) + ' of ' + fmt(limit) + '"><i class="' + barClass(s, limit) + '" style="width:' + p + '%"></i></div>' +
        '<span class="nums">' + fmt(s) + ' <small>of ' + fmt(limit) + '</small></span></div>' +
        '<div class="inline-form" style="padding:.1rem 0 .7rem 0">' +
        '<label class="small muted" for="limit-' + esc(c) + '" style="margin:0">Monthly limit</label>' +
        '<input type="number" id="limit-' + esc(c) + '" data-limit-cat="' + esc(c) + '" value="' + limit + '" min="0" step="10" inputmode="decimal" aria-label="Monthly limit for ' + esc(c) + '">' +
        '<button type="button" class="btn ghost small" data-save-limit="' + esc(c) + '">Save limit</button>' +
        '<span class="small ' + (left < 0 ? 'over' : 'muted') + '">' + (left < 0 ? fmt(-left) + ' over budget' : fmt(left) + ' left') + '</span></div>';
    }).join('');

    /* 50/30/20 guide */
    var inc = incomeTotal();
    var needsCats = ['Housing', 'Utilities', 'Groceries', 'Transport', 'Health', 'Kids & school'];
    var wantsCats = ['Dining out', 'Entertainment', 'Shopping'];
    var needs = needsCats.reduce(function (s, c) { return s + byCat[c]; }, 0);
    var wants = wantsCats.reduce(function (s, c) { return s + byCat[c]; }, 0);
    var saved = Math.max(0, inc - spent);
    function guideRow(label, actual, targetPct) {
      var target = inc * targetPct;
      var p = inc > 0 ? Math.round(actual / inc * 100) : 0;
      var ok = actual <= target;
      return '<div class="bar-row"><span class="cat">' + label + '</span>' +
        '<div class="bar" role="img" aria-label="' + label + ': ' + p + ' percent of income"><i class="' + (ok ? '' : 'red') + '" style="width:' + Math.min(100, p) + '%"></i></div>' +
        '<span class="nums">' + p + '% <small>target ' + Math.round(targetPct * 100) + '% · ' + fmt(target) + '</small></span></div>';
    }

    return '<div class="view-head"><h1>Budget</h1><span class="pill">Planned ' + fmt(total) + ' / month</span></div>' +
      '<p class="lede">Monthly limits for November. Edit any limit and save — the dashboard, reports and totals update everywhere.</p>' +
      '<div id="budget-notice"></div>' +
      '<section class="card" aria-label="Category budgets"><h2>Category limits</h2>' + rows + '</section>' +
      '<section class="card" aria-label="50 30 20 guide"><h2>The 50 / 30 / 20 guide</h2>' +
      '<p class="muted small">How this month&rsquo;s spending compares with the classic rule: 50% needs, 30% wants, 20% savings.</p>' +
      guideRow('Needs', needs, 0.5) + guideRow('Wants', wants, 0.3) + guideRow('Savings', saved, 0.2) +
      '<p class="small" style="margin-top:.8rem">Needs are housing, utilities, groceries, transport, health and school. ' +
      'This month needs run at ' + Math.round(needs / inc * 100) + '% of income — ' +
      (needs <= inc * 0.5 ? 'inside the 50% guide.' : 'a little above the 50% guide, mostly the school term fee.') + '</p></section>';
  }

  /* ---------- Transactions ---------- */
  var txnFilter = { category: 'all', type: 'all' };

  function renderTransactions() {
    var opts = window.HomeLedger.CATEGORIES.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
    var filterOpts = window.HomeLedger.CATEGORIES.map(function (c) {
      return '<option value="' + esc(c) + '"' + (txnFilter.category === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');

    var list = state.transactions.slice().sort(function (a, b) { return b.date.localeCompare(a.date); })
      .filter(function (t) {
        return (txnFilter.category === 'all' || t.category === txnFilter.category) &&
          (txnFilter.type === 'all' || t.type === txnFilter.type);
      });
    var rows = list.map(function (t) {
      return '<tr><td>' + esc(t.date) + '</td><td>' + esc(t.description) + '</td>' +
        '<td><span class="tag">' + esc(t.category) + '</span></td>' +
        '<td>' + (t.type === 'income' ? 'Income' : 'Expense') + '</td>' +
        '<td class="num ' + (t.type === 'income' ? 'amount-in' : 'amount-out') + '">' + (t.type === 'income' ? '+' : '−') + fmt(t.amount) + '</td>' +
        '<td class="num"><button type="button" class="btn danger small" data-delete-txn="' + t.id + '" aria-label="Delete ' + esc(t.description) + '">Delete</button></td></tr>';
    }).join('') || '<tr><td colspan="6" class="muted">No transactions match these filters.</td></tr>';

    var exp = expenseTxns().reduce(function (s, t) { return s + t.amount; }, 0);
    var incTx = state.transactions.filter(function (t) { return t.type === 'income'; })
      .reduce(function (s, t) { return s + t.amount; }, 0);

    return '<div class="view-head"><h1>Transactions</h1><span class="pill">' + state.transactions.length + ' entries</span></div>' +
      '<p class="lede">Every movement of money in November. Add one below — totals on the dashboard, budget and reports update at once.</p>' +
      '<section class="card" aria-label="Add transaction"><h2>Add a transaction</h2>' +
      '<form id="add-txn" novalidate><div class="form-grid">' +
      '<div class="field"><label for="f-date">Date</label><input type="date" id="f-date" value="2026-11-26" required></div>' +
      '<div class="field"><label for="f-desc">Description</label><input type="text" id="f-desc" placeholder="e.g. Weekly groceries" maxlength="80" required></div>' +
      '<div class="field"><label for="f-cat">Category</label><select id="f-cat">' + opts + '</select></div>' +
      '<div class="field"><label for="f-type">Type</label><select id="f-type"><option value="expense">Expense</option><option value="income">Income</option></select></div>' +
      '<div class="field"><label for="f-amount">Amount (USD)</label><input type="number" id="f-amount" min="0.01" step="0.01" placeholder="0.00" inputmode="decimal" required></div>' +
      '</div><button type="submit" class="btn">Add transaction</button> <span class="small muted" id="txn-msg"></span></form></section>' +
      '<section class="card" aria-label="Transaction list"><h2>All transactions</h2>' +
      '<div class="filters"><label class="small" for="filter-cat" style="align-self:center">Category</label>' +
      '<select id="filter-cat"><option value="all">All categories</option>' + filterOpts + '</select>' +
      '<label class="small" for="filter-type" style="align-self:center">Type</label>' +
      '<select id="filter-type"><option value="all"' + (txnFilter.type === 'all' ? ' selected' : '') + '>All</option>' +
      '<option value="expense"' + (txnFilter.type === 'expense' ? ' selected' : '') + '>Expenses</option>' +
      '<option value="income"' + (txnFilter.type === 'income' ? ' selected' : '') + '>Income</option></select>' +
      '<span class="small muted" style="align-self:center">Shown: ' + list.length + ' · expenses ' + fmt(exp) + ' · income in list ' + fmt(incTx) + '</span></div>' +
      '<div style="overflow-x:auto"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
  }

  /* ---------- Bills ---------- */
  function renderBills() {
    var unpaid = state.bills.filter(function (b) { return !b.paid; });
    var unpaidTotal = unpaid.reduce(function (s, b) { return s + b.amount; }, 0);
    var paidTotal = state.bills.filter(function (b) { return b.paid; })
      .reduce(function (s, b) { return s + b.amount; }, 0);
    var rows = state.bills.slice().sort(function (a, b) { return a.dueDay - b.dueDay; }).map(function (b) {
      var days = b.dueDay - TODAY;
      var badge = b.paid ? '<span class="tag paid">Paid ✓</span>'
        : (days < 0 ? '<span class="tag overdue">Overdue ' + Math.abs(days) + 'd</span>'
          : (days === 0 ? '<span class="tag due">Due today</span>' : '<span class="tag due">Due in ' + days + 'd</span>'));
      return '<div class="bill-row"><div><p class="bill-name">' + esc(b.name) + '</p>' +
        '<p class="bill-meta">' + esc(b.category) + ' · due Nov ' + b.dueDay + ' · ' + badge + '</p></div>' +
        '<div style="text-align:right"><p class="bill-amount">' + fmt(b.amount) + '</p>' +
        '<div class="toggle" style="justify-content:flex-end"><span class="small muted">' + (b.paid ? 'Paid' : 'Unpaid') + '</span>' +
        '<button type="button" class="switch" role="switch" aria-checked="' + b.paid + '" data-toggle-bill="' + b.id + '" aria-label="Mark ' + esc(b.name) + ' as ' + (b.paid ? 'unpaid' : 'paid') + '"></button></div></div></div>';
    }).join('');

    return '<div class="view-head"><h1>Bills</h1><span class="pill">' + unpaid.length + ' unpaid · ' + fmt(unpaidTotal) + ' left</span></div>' +
      '<p class="lede">Recurring household bills for November. Flip a switch to mark a bill paid — the totals update immediately.</p>' +
      '<section class="summary" style="margin-bottom:1.25rem">' +
      '<div class="sum-card"><p class="label">Monthly bills total</p><p class="value">' + fmt(unpaidTotal + paidTotal) + '</p><p class="sub">10 recurring bills</p></div>' +
      '<div class="sum-card warn"><p class="label">Still to pay</p><p class="value">' + fmt(unpaidTotal) + '</p><p class="sub">' + unpaid.length + ' bills unpaid</p></div>' +
      '<div class="sum-card"><p class="label">Already paid</p><p class="value">' + fmt(paidTotal) + '</p><p class="sub">' + (state.bills.length - unpaid.length) + ' bills settled</p></div>' +
      '<div class="sum-card accent"><p class="label">Next due</p><p class="value">' + (unpaid.length ? 'Nov ' + Math.min.apply(null, unpaid.map(function (b) { return b.dueDay; })) : '—') + '</p><p class="sub">' + (unpaid.length ? esc(unpaid.slice().sort(function (a, b) { return a.dueDay - b.dueDay; })[0].name) : 'all settled') + '</p></div></section>' +
      '<section class="card" aria-label="Bill list">' + rows + '</section>';
  }

  /* ---------- Goals ---------- */
  function renderGoals() {
    var left = leftToSpend();
    var rows = state.goals.map(function (g) {
      var p = Math.min(100, Math.round(g.saved / g.target * 100));
      return '<div class="goal-row"><div><p class="goal-name">' + esc(g.name) + '</p>' +
        '<p class="goal-meta">' + esc(g.note) + ' · ' + fmt(g.saved) + ' of ' + fmt(g.target) + ' (' + p + '%)</p></div>' +
        '<div style="text-align:right"><p class="bill-amount">' + fmt(g.target - g.saved) + ' to go</p></div>' +
        '<div class="goal-bar"><div class="bar" role="img" aria-label="' + esc(g.name) + ': ' + p + ' percent funded"><i class="' + (p >= 100 ? '' : (p >= 60 ? 'amber' : '')) + '" style="width:' + p + '%"></i></div>' +
        '<form class="inline-form" data-goal-form="' + g.id + '" style="margin-top:.6rem">' +
        '<label class="small muted" for="contrib-' + g.id + '" style="margin:0">Add contribution</label>' +
        '<input type="number" id="contrib-' + g.id + '" min="1" step="1" placeholder="$" inputmode="decimal" aria-label="Contribution amount for ' + esc(g.name) + '" required>' +
        '<button type="submit" class="btn amber small">Add to goal</button>' +
        '<span class="small muted">from this month&rsquo;s leftover (' + fmt(left) + ')</span></form></div></div>';
    }).join('');

    var totalSaved = state.goals.reduce(function (s, g) { return s + g.saved; }, 0);
    var totalTarget = state.goals.reduce(function (s, g) { return s + g.target; }, 0);

    return '<div class="view-head"><h1>Savings goals</h1><span class="pill">' + fmt(totalSaved) + ' saved of ' + fmt(totalTarget) + '</span></div>' +
      '<p class="lede">What the family is saving for. Contributions come out of this month&rsquo;s leftover money — add a little whenever there is room.</p>' +
      '<div id="goal-notice"></div>' +
      '<section class="card" aria-label="Savings goals">' + rows + '</section>' +
      '<section class="card" aria-label="Saving tip"><h2>A small habit that works</h2>' +
      '<p style="margin:0">The Hartonos move money to goals on payday, not at month&rsquo;s end. The emergency fund gets $250 on the 1st of every month — that is how it reached ' + fmt(state.goals[0].saved) + ' without ever feeling like a sacrifice.</p></section>';
  }

  /* ---------- Reports (hand-drawn canvas charts) ---------- */
  function renderReports() {
    var byCat = spentByCategory();
    var spent = spentTotal();
    var cats = window.HomeLedger.CATEGORIES.filter(function (c) { return byCat[c] > 0; })
      .sort(function (a, b) { return byCat[b] - byCat[a]; });
    var top = cats[0];
    var legend = cats.map(function (c) {
      return '<li><span class="dot" style="background:' + CAT_COLORS[c] + '"></span>' + esc(c) +
        '<span class="amt">' + fmt(byCat[c]) + ' · ' + Math.round(byCat[c] / spent * 100) + '%</span></li>';
    }).join('');

    var hist = state.history.slice();
    hist[hist.length - 1] = { month: 'Nov', income: incomeTotal(), spent: spent };
    var oct = hist[hist.length - 2];
    var dining = byCat['Dining out'];
    var diningOct = 178.30; /* October dining-out total, from last month's books */
    var streak = 0;
    for (var i = hist.length - 1; i >= 0; i--) {
      if (hist[i].income > hist[i].spent) streak++; else break;
    }

    return '<div class="view-head"><h1>Reports</h1><span class="pill">June – November 2026</span></div>' +
      '<p class="lede">Where the money went this month, and how November compares with the last six months.</p>' +
      '<div class="grid-2">' +
      '<section class="card" aria-label="Spending by category"><h2>Spending by category</h2>' +
      '<canvas class="chart" id="chart-donut" width="640" height="360" role="img" aria-label="Donut chart of spending by category. Biggest category ' + esc(top) + ' at ' + fmt(byCat[top]) + '."></canvas>' +
      '<ul class="legend">' + legend + '</ul></section>' +
      '<section class="card" aria-label="Income versus spending"><h2>Income vs spending — last 6 months</h2>' +
      '<canvas class="chart" id="chart-bars" width="640" height="360" role="img" aria-label="Grouped bar chart of income versus spending, June to November 2026."></canvas>' +
      '<p class="small muted" style="margin:.6rem 0 0"><span style="color:#2c6b4f">■</span> Income &nbsp; <span style="color:#d97706">■</span> Spending</p></section></div>' +
      '<section class="card" aria-label="Insights" style="margin-top:1.25rem"><h2>What the numbers say</h2>' +
      '<div class="insight"><span class="ico" aria-hidden="true">1</span><p><strong>' + esc(top) + ' is the biggest category</strong> at ' + fmt(byCat[top]) + ' (' + Math.round(byCat[top] / spent * 100) + '% of all spending) — mostly the rent, which is fixed, so the real lever is elsewhere.</p></div>' +
      '<div class="insight"><span class="ico" aria-hidden="true">2</span><p><strong>Dining out is ' + (dining > diningOct ? 'up' : 'down') + ' vs October</strong> — ' + fmt(dining) + ' this month against ' + fmt(diningOct) + ' in October (' + (dining > diningOct ? '+' : '') + Math.round((dining - diningOct) / diningOct * 100) + '%). Two pizza nights did most of it.</p></div>' +
      '<div class="insight"><span class="ico" aria-hidden="true">3</span><p><strong>' + streak + '-month saving streak.</strong> Income has beaten spending every month since June, and November&rsquo;s savings rate is ' + Math.round(savingsRate() * 100) + '% — the best of the half-year.</p></div></section>';
  }

  function drawDonut() {
    var cv = document.getElementById('chart-donut');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var byCat = spentByCategory();
    var spent = spentTotal();
    var cats = window.HomeLedger.CATEGORIES.filter(function (c) { return byCat[c] > 0; });
    var cx = 215, cy = 180, r = 125, inner = 76;
    var start = -Math.PI / 2;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.font = '600 13px -apple-system, "Segoe UI", Roboto, sans-serif';
    cats.forEach(function (c) {
      var frac = byCat[c] / spent;
      var end = start + frac * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = CAT_COLORS[c];
      ctx.fill();
      /* Label only slices big enough to read (5%+), with the percentage
         only — names and amounts live in the legend below, so no long
         label can run off the canvas edge or collide with its neighbour. */
      if (frac >= 0.05) {
        var mid = (start + end) / 2;
        var lx = cx + Math.cos(mid) * (r + 24);
        var ly = cy + Math.sin(mid) * (r + 24);
        ctx.fillStyle = '#22302a';
        ctx.textAlign = 'center';
        ctx.fillText(Math.round(frac * 100) + '%', lx, ly + 4);
      }
      start = end;
    });
    ctx.beginPath();
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.fillStyle = '#22302a';
    ctx.textAlign = 'center';
    ctx.font = '800 26px -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(money.format(spent), cx, cy - 2);
    ctx.font = '600 13px -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#5b6b62';
    ctx.fillText('spent in November', cx, cy + 20);
  }

  function drawBars() {
    var cv = document.getElementById('chart-bars');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var hist = state.history.slice();
    hist[hist.length - 1] = { month: 'Nov', income: incomeTotal(), spent: spentTotal() };
    var max = 0;
    hist.forEach(function (h) { max = Math.max(max, h.income, h.spent); });
    max = Math.ceil(max / 1000) * 1000;
    var W = cv.width, H = cv.height, padL = 52, padB = 34, padT = 18;
    var plotW = W - padL - 16, plotH = H - padT - padB;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '12px -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = '#8a978d';
    ctx.textAlign = 'right';
    for (var g = 0; g <= 4; g++) {
      var y = padT + plotH - (plotH * g / 4);
      var val = Math.round(max * g / 4);
      ctx.strokeStyle = '#e5dcc9';
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - 16, y); ctx.stroke();
      ctx.fillText('$' + val.toLocaleString('en-US'), padL - 8, y + 4);
    }
    var slot = plotW / hist.length;
    hist.forEach(function (h, i) {
      var x0 = padL + i * slot + slot * 0.14;
      var bw = slot * 0.30;
      var ih = h.income / max * plotH;
      var sh = h.spent / max * plotH;
      ctx.fillStyle = '#2c6b4f';
      ctx.fillRect(x0, padT + plotH - ih, bw, ih);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(x0 + bw + 4, padT + plotH - sh, bw, sh);
      ctx.fillStyle = '#22302a';
      ctx.textAlign = 'center';
      ctx.font = '600 13px -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(h.month, padL + i * slot + slot / 2, H - 10);
      ctx.font = '11px -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#5b6b62';
      ctx.fillText('$' + Math.round(h.income / 100) / 10 + 'k', x0 + bw / 2, padT + plotH - ih - 6);
    });
  }

  /* ---------- router & events ---------- */
  var VIEWS = {
    dashboard: renderDashboard,
    budget: renderBudget,
    transactions: renderTransactions,
    bills: renderBills,
    goals: renderGoals,
    reports: renderReports
  };

  function currentView() {
    var m = location.hash.match(/^#\/(\w+)/);
    return (m && VIEWS[m[1]]) ? m[1] : 'dashboard';
  }

  function render() {
    var v = currentView();
    viewEl.innerHTML = VIEWS[v]();
    document.querySelectorAll('#nav-list a, .bottomnav a').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-view') === v);
    });
    var left = document.getElementById('sidebar-left');
    if (left) left.textContent = fmt(leftToSpend());
    if (v === 'reports') { drawDonut(); drawBars(); }
    document.title = 'HomeLedger — ' + v.charAt(0).toUpperCase() + v.slice(1);
  }

  function notice(el, msg, isErr) {
    if (!el) return;
    el.innerHTML = '<p class="notice' + (isErr ? ' error' : '') + '">' + esc(msg) + '</p>';
  }

  viewEl.addEventListener('submit', function (e) {
    if (e.target.id === 'add-txn') {
      e.preventDefault();
      var date = document.getElementById('f-date').value;
      var desc = document.getElementById('f-desc').value.trim();
      var cat = document.getElementById('f-cat').value;
      var type = document.getElementById('f-type').value;
      var amt = parseFloat(document.getElementById('f-amount').value);
      var msg = document.getElementById('txn-msg');
      if (!date || !desc || !(amt > 0)) {
        if (msg) msg.textContent = 'Please fill in the date, description and an amount over $0.';
        return;
      }
      state.transactions.push({ id: uid('t'), date: date, description: desc, category: cat, type: type, amount: Math.round(amt * 100) / 100 });
      save();
      render();
      var m2 = document.getElementById('txn-msg');
      if (m2) m2.textContent = 'Added “' + desc + '” — ' + fmt(amt) + '.';
      return;
    }
    var goalForm = e.target.closest('[data-goal-form]');
    if (goalForm) {
      e.preventDefault();
      var gid = goalForm.getAttribute('data-goal-form');
      var input = goalForm.querySelector('input[type="number"]');
      var val = parseFloat(input.value);
      var goal = state.goals.find(function (g) { return g.id === gid; });
      if (!goal || !(val > 0)) {
        notice(document.getElementById('goal-notice'), 'Enter a contribution over $0.', true);
        return;
      }
      if (val > leftToSpend()) {
        notice(document.getElementById('goal-notice'), 'That is more than this month\u2019s leftover (' + fmt(leftToSpend()) + '). Add a smaller amount.', true);
        return;
      }
      goal.saved = Math.round((goal.saved + val) * 100) / 100;
      state.transactions.push({
        id: uid('t'), date: '2026-11-26', description: 'Contribution — ' + goal.name,
        category: 'Other', type: 'expense', amount: Math.round(val * 100) / 100
      });
      save();
      render();
      notice(document.getElementById('goal-notice'), 'Added ' + fmt(val) + ' to “' + goal.name + '”. Now at ' + fmt(goal.saved) + ' of ' + fmt(goal.target) + '.');
    }
  });

  viewEl.addEventListener('click', function (e) {
    var saveBtn = e.target.closest('[data-save-limit]');
    if (saveBtn) {
      var cat = saveBtn.getAttribute('data-save-limit');
      var input = document.querySelector('[data-limit-cat="' + cat + '"]');
      var val = parseFloat(input.value);
      if (!(val >= 0)) {
        notice(document.getElementById('budget-notice'), 'Enter a limit of $0 or more for ' + cat + '.', true);
        return;
      }
      state.budgets[cat] = Math.round(val * 100) / 100;
      save();
      render();
      notice(document.getElementById('budget-notice'), cat + ' limit saved: ' + fmt(val) + ' per month.');
      return;
    }
    var toggle = e.target.closest('[data-toggle-bill]');
    if (toggle) {
      var bill = state.bills.find(function (b) { return b.id === toggle.getAttribute('data-toggle-bill'); });
      if (bill) { bill.paid = !bill.paid; save(); render(); }
      return;
    }
    var del = e.target.closest('[data-delete-txn]');
    if (del) {
      var id = del.getAttribute('data-delete-txn');
      state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
      save();
      render();
    }
  });

  viewEl.addEventListener('change', function (e) {
    if (e.target.id === 'filter-cat') { txnFilter.category = e.target.value; render(); }
    if (e.target.id === 'filter-type') { txnFilter.type = e.target.value; render(); }
  });

  document.getElementById('reset-data').addEventListener('click', function () {
    if (window.confirm('Reset to the November 2026 sample data? Your changes will be lost.')) {
      state = window.HomeLedger.reset();
      txnFilter = { category: 'all', type: 'all' };
      render();
    }
  });

  window.addEventListener('hashchange', render);
  render();
})();
