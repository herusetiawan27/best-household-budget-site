/* HomeLedger app v2 — single-page app, hash routing, localStorage persistence.
   No libraries, no network requests. All charts are drawn by hand on canvas.

   One ledger (state.transactions) spans June–November 2026 and every figure
   on every screen is computed from it, so an edit anywhere shows up
   everywhere: account balances, budget bars, reports, projections. */
(function () {
  'use strict';

  var HL = window.HomeLedger;
  var state = HL.load();
  var viewEl = document.getElementById('view');
  var CUR = HL.CURRENT_MONTH;                 /* '2026-11' */
  var PREV = '2026-10';
  var TODAY = HL.TODAY;                       /* { date, day, daysInMonth } */
  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  var CAT_COLORS = {
    'Groceries': '#2c6b4f', 'Housing': '#1d4d3b', 'Utilities': '#d97706',
    'Transport': '#7c5cbf', 'Dining out': '#c2410c', 'Health': '#0e7490',
    'Kids & school': '#b45309', 'Entertainment': '#be185d', 'Shopping': '#4d7c0f',
    'Other': '#64748b'
  };
  var NEEDS = ['Housing', 'Utilities', 'Groceries', 'Transport', 'Health', 'Kids & school'];
  var WANTS = ['Dining out', 'Entertainment', 'Shopping'];
  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  /* ---------- helpers & derived figures ---------- */
  function fmt(n) { return money.format(n); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e4); }
  function save() { HL.save(state); }
  function monthOf(t) { return t.date.slice(0, 7); }
  function txnsIn(key) { return state.transactions.filter(function (t) { return monthOf(t) === key; }); }
  function sumType(list, type) {
    return list.reduce(function (s, t) { return t.type === type ? s + t.amount : s; }, 0);
  }
  function monthIncome(key) { return sumType(txnsIn(key), 'income'); }
  function monthExpenses(key) { return sumType(txnsIn(key), 'expense'); }
  function spentByCategory(key) {
    var out = {};
    HL.CATEGORIES.forEach(function (c) { out[c] = 0; });
    txnsIn(key).forEach(function (t) {
      if (t.type === 'expense') out[t.category] = (out[t.category] || 0) + t.amount;
    });
    return out;
  }
  function budgetTotal() {
    return Object.keys(state.budgets).reduce(function (s, k) { return s + state.budgets[k]; }, 0);
  }
  function accountById(id) {
    return state.accounts.find(function (a) { return a.id === id; }) || state.accounts[0];
  }
  function accountName(id) { var a = accountById(id); return a ? a.name : '—'; }
  /* Balance = opening (1 Jun 2026) + every ledger movement on the account.
     'move' rows are top-ups between the family's own accounts: out of the
     source account, into the destination, never income or spending. */
  function accountBalance(id) {
    var a = accountById(id);
    var bal = a ? a.opening : 0;
    state.transactions.forEach(function (t) {
      if (t.type === 'move') {
        if (t.account === id) bal -= t.amount;
        if (t.toAccount === id) bal += t.amount;
      } else if (t.account === id) {
        if (t.type === 'income') bal += t.amount;
        else bal -= t.amount; /* expenses and goal transfers leave the account */
      }
    });
    return Math.round(bal * 100) / 100;
  }
  function netPosition() {
    return state.accounts.reduce(function (s, a) { return s + accountBalance(a.id); }, 0);
  }
  function leftToSpend() { return monthIncome(CUR) - monthExpenses(CUR); }
  function savingsRate(key) {
    var inc = monthIncome(key);
    return inc > 0 ? Math.max(0, (inc - monthExpenses(key)) / inc) : 0;
  }
  function pctOf(part, whole) { return whole > 0 ? Math.min(100, Math.round(part / whole * 100)) : 0; }
  /* Amber once a category passes 80% of its limit, red only when over. */
  function barClass(spent, limit) {
    if (spent > limit) return 'red';
    return pctOf(spent, limit) >= 80 ? 'amber' : '';
  }
  function monthLabel(key) {
    var m = HL.MONTHS.find(function (x) { return x.key === key; });
    return m ? m.label : key;
  }
  function addMonthsLabel(key, n) {
    var y = parseInt(key.slice(0, 4), 10);
    var m = parseInt(key.slice(5, 7), 10) - 1 + n;
    y += Math.floor(m / 12); m = m % 12;
    return MONTH_NAMES[m] + ' ' + y;
  }
  function shortDate(iso) { /* '2026-11-03' -> 'Nov 3' */
    var m = HL.MONTHS.find(function (x) { return x.key === iso.slice(0, 7); });
    return (m ? m.short : iso.slice(5, 7)) + ' ' + parseInt(iso.slice(8, 10), 10);
  }
  /* Month-over-month delta chip. invert=true for spending (up is bad). */
  function deltaChip(cur, prev, invert) {
    if (!(prev > 0)) return '';
    var d = (cur - prev) / prev * 100;
    var up = d >= 0;
    var good = invert ? !up : up;
    return ' <span class="delta ' + (good ? 'good' : 'bad') + '">' + (up ? '▲' : '▼') + ' ' +
      Math.abs(Math.round(d)) + '% vs Oct</span>';
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 600);
  }
  function notice(el, msg, isErr) {
    if (el) el.innerHTML = '<p class="notice' + (isErr ? ' error' : '') + '">' + esc(msg) + '</p>';
  }

  /* Budget health: 60% categories inside their limit + 40% savings rate
     (a 25% savings rate earns full marks on that half). */
  function healthScore(key) {
    var byCat = spentByCategory(key);
    var within = HL.CATEGORIES.filter(function (c) { return byCat[c] <= (state.budgets[c] || 0); }).length;
    var score = Math.round(100 * (0.6 * (within / HL.CATEGORIES.length) +
      0.4 * Math.min(1, savingsRate(key) / 0.25)));
    return { score: score, within: within, total: HL.CATEGORIES.length };
  }

  function categoryBarRow(cat, spent, limit) {
    var p = pctOf(spent, limit);
    var over = spent > limit;
    return '<div class="bar-row"><span class="cat">' + esc(cat) + '</span>' +
      '<div class="bar" role="img" aria-label="' + esc(cat) + ': ' + fmt(spent) + ' of ' + fmt(limit) + '"><i class="' + barClass(spent, limit) + '" style="width:' + p + '%"></i></div>' +
      '<span class="nums">' + fmt(spent) + ' <small>of ' + fmt(limit) + (over ? ' · <span class="over">' + fmt(spent - limit) + ' over</span>' : '') + '</small></span></div>';
  }

  /* ---------- Dashboard ---------- */
  function renderDashboard() {
    var inc = monthIncome(CUR), spent = monthExpenses(CUR);
    var incPrev = monthIncome(PREV), spentPrev = monthExpenses(PREV);
    var rate = savingsRate(CUR);
    var health = healthScore(CUR);
    var healthWord = health.score >= 80 ? 'Excellent' : (health.score >= 60 ? 'Healthy' : (health.score >= 40 ? 'Watch it' : 'Tight'));

    /* Spending pace: project the month-end total at today's daily rate. */
    var daily = spent / TODAY.day;
    var projected = daily * TODAY.daysInMonth;
    var plan = budgetTotal();
    var pacePct = pctOf(projected, plan);
    var paceVerdict = projected <= plan
      ? '<span class="tag paid">On pace</span> Projected to finish at <strong>' + fmt(projected) + '</strong> — ' + fmt(plan - projected) + ' under the ' + fmt(plan) + ' plan.'
      : '<span class="tag overdue">Running hot</span> Projected to finish at <strong>' + fmt(projected) + '</strong> — ' + fmt(projected - plan) + ' over the ' + fmt(plan) + ' plan. Ease off by about ' + fmt((projected - plan) / (TODAY.daysInMonth - TODAY.day + 1)) + ' a day to land on plan.';

    var acctCards = state.accounts.map(function (a) {
      return '<div class="sum-card"><p class="label">' + esc(a.name) + '</p>' +
        '<p class="value">' + fmt(accountBalance(a.id)) + '</p><p class="sub">' + esc(a.kind) + '</p></div>';
    }).join('');

    var upcoming = state.bills.filter(function (b) { return !b.payment; })
      .sort(function (a, b) { return a.dueDay - b.dueDay; }).slice(0, 3);
    var strip = upcoming.map(function (b) {
      var days = b.dueDay - TODAY.day;
      var when = days < 0 ? '<span class="over">overdue ' + Math.abs(days) + 'd</span>'
        : (days === 0 ? 'due today' : 'in ' + days + ' days');
      return '<div class="bill-chip"><p class="bill-chip-name">' + esc(b.name) + '</p>' +
        '<p class="bill-chip-meta">Nov ' + b.dueDay + ' · ' + when + '</p>' +
        '<p class="bill-chip-amt">' + fmt(b.amount) + '</p></div>';
    }).join('');

    var recent = state.transactions.slice()
      .sort(function (a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); }).slice(0, 6);
    var recentRows = recent.map(function (t) {
      var sign = t.type === 'income' ? '+' : (t.type === 'move' ? '⇄' : '−');
      var cls = t.type === 'income' ? 'amount-in' : (t.type === 'expense' ? 'amount-out' : '');
      return '<tr><td>' + shortDate(t.date) + '</td><td>' + esc(t.description) + (t.recurring ? ' <span class="recur" title="Recurring monthly">↻</span>' : '') + '</td>' +
        '<td><span class="tag">' + esc(t.category) + '</span></td><td>' + esc(accountName(t.account)) + '</td>' +
        '<td class="num ' + cls + '">' + sign + fmt(t.amount) + '</td></tr>';
    }).join('');

    var byCat = spentByCategory(CUR);
    var bars = HL.CATEGORIES.map(function (c) {
      return categoryBarRow(c, byCat[c], state.budgets[c]);
    }).join('');

    var C = (2 * Math.PI * 50).toFixed(1);
    return '<div class="view-head"><h1>Good evening, Hartonos</h1><span class="pill green">November 2026</span></div>' +
      '<p class="lede">Six months of money in one ledger — three accounts, every bill and goal, all adding up live.</p>' +
      '<section class="summary" aria-label="Accounts and net position">' +
      '<div class="sum-card accent"><p class="label">Net position</p><p class="value">' + fmt(netPosition()) + '</p><p class="sub">across ' + state.accounts.length + ' accounts</p></div>' +
      acctCards + '</section>' +
      '<section class="summary" aria-label="This month">' +
      '<div class="sum-card"><p class="label">Income — November</p><p class="value">' + fmt(inc) + '</p><p class="sub">' + deltaChip(inc, incPrev, false) + '</p></div>' +
      '<div class="sum-card"><p class="label">Spent — November</p><p class="value">' + fmt(spent) + '</p><p class="sub">' + deltaChip(spent, spentPrev, true) + '</p></div>' +
      '<div class="sum-card"><p class="label">Left to spend</p><p class="value">' + fmt(inc - spent) + '</p><p class="sub">of ' + fmt(plan) + ' planned</p></div>' +
      '<div class="sum-card"><p class="label">Savings rate</p><p class="value">' + Math.round(rate * 100) + '%</p><p class="sub">target 20%</p></div>' +
      '</section>' +
      '<div class="grid-2"><section class="card" aria-label="Budget health score">' +
      '<h2>Budget health score</h2><div class="health">' +
      '<svg class="ring" width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="Budget health score ' + health.score + ' out of 100">' +
      '<circle cx="60" cy="60" r="50" fill="none" stroke="#f3ecdd" stroke-width="12"/>' +
      '<circle cx="60" cy="60" r="50" fill="none" stroke="#2c6b4f" stroke-width="12" stroke-linecap="round" ' +
      'stroke-dasharray="' + (health.score / 100 * 314.16).toFixed(1) + ' ' + C + '" transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="57" text-anchor="middle" font-size="22" font-weight="800" fill="#22302a">' + health.score + '</text>' +
      '<text x="60" y="76" text-anchor="middle" font-size="11" fill="#5b6b62">of 100</text></svg>' +
      '<div class="health-text"><p class="big">' + healthWord + '</p>' +
      '<p class="muted">' + health.within + ' of ' + health.total + ' categories are inside their limits, and the family is saving ' +
      Math.round(rate * 100) + '% of income. The score blends the two: 60% staying inside limits, 40% saving toward a 25% rate.</p></div>' +
      '</div></section>' +
      '<section class="card" aria-label="Spending pace"><h2>Spending pace</h2>' +
      '<p style="margin:.1rem 0 .6rem">Spent <strong>' + fmt(spent) + '</strong> in ' + TODAY.day + ' days — about <strong>' + fmt(daily) + ' a day</strong>.</p>' +
      '<div class="bar" role="img" aria-label="Projected month-end spending ' + fmt(projected) + ' against a plan of ' + fmt(plan) + '"><i class="' + (projected > plan ? 'red' : (pacePct >= 80 ? 'amber' : '')) + '" style="width:' + pacePct + '%"></i></div>' +
      '<p class="small" style="margin:.6rem 0 0">' + paceVerdict + '</p>' +
      '<p class="small muted" style="margin:.4rem 0 0">' + (TODAY.daysInMonth - TODAY.day) + ' days left in November.</p></section></div>' +
      '<section class="card" aria-label="Cash flow, last six months"><h2>Cash flow — June to November</h2>' +
      '<div class="chart-wrap"><canvas class="chart" id="chart-flow" width="980" height="330" role="img" aria-label="Bar chart of monthly net cash flow, June to November 2026. November is the strongest month so far."></canvas>' +
      '<div class="chart-tip" id="chart-tip" hidden></div></div>' +
      '<p class="small muted" style="margin:.6rem 0 0">Net cash flow per month (income − spending). Hover a bar for the exact figures.</p></section>' +
      '<section class="card" aria-label="Upcoming bills"><h2>Next bills due</h2>' +
      '<div class="bill-strip">' + strip + '</div>' +
      '<p class="small muted" style="margin:.7rem 0 0"><a href="#/bills">See all bills →</a></p></section>' +
      '<section class="card" aria-label="Spending by category"><h2>Spending vs budget — November</h2>' + bars + '</section>' +
      '<section class="card" aria-label="Recent transactions"><h2>Recent transactions</h2>' +
      '<div style="overflow-x:auto"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Account</th><th class="num">Amount</th></tr></thead><tbody>' + recentRows + '</tbody></table></div>' +
      '<p class="small muted" style="margin:.7rem 0 0"><a href="#/transactions">See all transactions →</a></p></section>';
  }

  /* ---------- Budget ---------- */
  var expandedCats = {};

  function catItems(key, cat) {
    return txnsIn(key).filter(function (t) { return t.category === cat && t.type === 'expense'; })
      .sort(function (a, b) { return b.amount - a.amount; });
  }

  function budgetDetailHTML(cat) {
    var items = catItems(CUR, cat);
    if (!items.length) return '<p class="small muted" style="margin:.4rem 0">Nothing spent in ' + esc(cat) + ' yet this month.</p>';
    var top = items.slice(0, 5).map(function (t) {
      return '<div class="detail-row"><span>' + shortDate(t.date) + ' · ' + esc(t.description) + '</span>' +
        '<span class="muted">' + esc(accountName(t.account)) + '</span><span class="num">' + fmt(t.amount) + '</span></div>';
    }).join('');
    var rest = items.slice(5);
    var restLine = rest.length
      ? '<p class="small muted" style="margin:.35rem 0 0">+ ' + rest.length + ' more totalling ' + fmt(rest.reduce(function (s, t) { return s + t.amount; }, 0)) + '</p>'
      : '';
    return '<p class="small muted" style="margin:.4rem 0 .2rem">Top items in ' + esc(cat) + ' this month:</p>' + top + restLine;
  }

  function analyzerHTML() {
    var inc = monthIncome(CUR);
    var byCat = spentByCategory(CUR);
    var spent = monthExpenses(CUR);
    function sumCats(list) { return list.reduce(function (s, c) { return s + byCat[c]; }, 0); }
    var needs = sumCats(NEEDS), wants = sumCats(WANTS);
    var saved = Math.max(0, inc - spent);
    function shareRow(label, actual, targetPct, kind) {
      var sharePct = inc > 0 ? Math.round(actual / inc * 100) : 0;
      var target = inc * targetPct;
      var off = kind === 'savings' ? actual < target : actual > target;
      return '<div class="bar-row"><span class="cat">' + label + '</span>' +
        '<div class="bar" role="img" aria-label="' + label + ': ' + sharePct + ' percent of income, target ' + Math.round(targetPct * 100) + ' percent"><i class="' + (off ? 'red' : '') + '" style="width:' + Math.min(100, sharePct) + '%"></i></div>' +
        '<span class="nums">' + sharePct + '% <small>target ' + Math.round(targetPct * 100) + '% · ' + fmt(target) + '</small></span></div>';
    }
    /* One concrete rebalancing suggestion, computed from this month's data. */
    var biggestWants = WANTS.slice().sort(function (a, b) { return byCat[b] - byCat[a]; })[0];
    var suggestion, verdict;
    if (wants > inc * 0.30) {
      var excess = wants - inc * 0.30;
      suggestion = 'Move <strong>' + fmt(excess) + '</strong> out of ' + esc(biggestWants) + ' — your biggest “wants” category at ' + fmt(byCat[biggestWants]) + ' — and into savings. That alone brings wants back to the 30% line.';
      verdict = 'Wants are crowding out savings this month.';
    } else if (needs > inc * 0.50) {
      var bigNeeds = NEEDS.slice().sort(function (a, b) { return byCat[b] - byCat[a]; })[0];
      suggestion = 'Needs run ' + fmt(needs - inc * 0.50) + ' over the 50% guide, led by ' + esc(bigNeeds) + ' (' + fmt(byCat[bigNeeds]) + '). Most of that is fixed (rent, school), so protect the savings rate by holding wants flat instead of cutting essentials.';
      verdict = 'Needs are heavy this month, but they are mostly fixed costs.';
    } else if (saved < inc * 0.20) {
      var shortfall = inc * 0.20 - saved;
      suggestion = 'You are ' + fmt(shortfall) + ' short of a 20% savings rate. Trimming ' + esc(biggestWants) + ' by that much — it is at ' + fmt(byCat[biggestWants]) + ' — closes the gap in one move.';
      verdict = 'Close to the guide on needs and wants; savings is the gap.';
    } else {
      suggestion = 'No rebalancing needed: needs, wants and savings all sit inside their guides. If anything, route the extra ' + fmt(saved - inc * 0.20) + ' above the 20% line to the Emergency fund.';
      verdict = 'Textbook month — all three shares are inside the 50 / 30 / 20 guides.';
    }
    return '<section class="card" aria-label="50 30 20 analyzer"><h2>50 / 30 / 20 analyzer</h2>' +
      '<p class="muted small">Actual split of November&rsquo;s income against the classic rule: 50% needs, 30% wants, 20% savings.</p>' +
      shareRow('Needs', needs, 0.5, 'spend') + shareRow('Wants', wants, 0.3, 'spend') + shareRow('Savings', saved, 0.2, 'savings') +
      '<p style="margin:.8rem 0 .3rem"><strong>' + verdict + '</strong></p>' +
      '<p class="small" style="margin:0">' + suggestion + '</p></section>';
  }

  function renderBudget() {
    var byCat = spentByCategory(CUR);
    var rows = HL.CATEGORIES.map(function (c) {
      var limit = state.budgets[c];
      var s = byCat[c];
      var p = pctOf(s, limit);
      var left = limit - s;
      var status = s > limit ? '<span class="tag overdue">Over budget</span>'
        : (p >= 80 ? '<span class="tag due">Watch — ' + p + '% used</span>' : '<span class="tag paid">On track</span>');
      var open = !!expandedCats[c];
      return '<div class="cat-block">' +
        '<div class="bar-row"><span class="cat"><button type="button" class="cat-toggle" data-toggle-cat="' + esc(c) + '" aria-expanded="' + open + '">' +
        (open ? '▾' : '▸') + ' ' + esc(c) + '</button></span>' +
        '<div class="bar" role="img" aria-label="' + esc(c) + ': ' + fmt(s) + ' of ' + fmt(limit) + '"><i class="' + barClass(s, limit) + '" style="width:' + p + '%"></i></div>' +
        '<span class="nums">' + fmt(s) + ' <small>of ' + fmt(limit) + '</small></span></div>' +
        '<div class="inline-form" style="padding:.1rem 0 .2rem 0">' + status +
        '<label class="small muted" for="limit-' + esc(c) + '" style="margin:0">Monthly limit</label>' +
        '<input type="number" id="limit-' + esc(c) + '" data-limit-cat="' + esc(c) + '" value="' + limit + '" min="0" step="10" inputmode="decimal" aria-label="Monthly limit for ' + esc(c) + '">' +
        '<button type="button" class="btn ghost small" data-save-limit="' + esc(c) + '">Save limit</button>' +
        '<span class="small ' + (left < 0 ? 'over' : 'muted') + '">' + (left < 0 ? fmt(-left) + ' over budget' : fmt(left) + ' left') + '</span></div>' +
        (open ? '<div class="cat-detail">' + budgetDetailHTML(c) + '</div>' : '') +
        '</div>';
    }).join('');

    return '<div class="view-head"><h1>Budget</h1><span class="pill">Planned ' + fmt(budgetTotal()) + ' / month</span></div>' +
      '<p class="lede">Monthly limits for November. Bars turn amber at 80% and red only when truly over. Click a category name to see its biggest items; edit any limit and save — every screen updates.</p>' +
      '<div id="budget-notice"></div>' +
      '<section class="card" aria-label="Category budgets"><h2>Category limits</h2>' + rows + '</section>' +
      analyzerHTML();
  }

  /* ---------- Transactions ---------- */
  var txnFilter = { q: '', month: CUR, category: 'all', account: 'all', type: 'all' };
  var editingId = null;

  function filteredTxns() {
    var q = txnFilter.q.trim().toLowerCase();
    return state.transactions.slice()
      .sort(function (a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); })
      .filter(function (t) {
        return (txnFilter.month === 'all' || monthOf(t) === txnFilter.month) &&
          (txnFilter.category === 'all' || t.category === txnFilter.category) &&
          (txnFilter.account === 'all' || t.account === txnFilter.account) &&
          (txnFilter.type === 'all' || t.type === txnFilter.type) &&
          (!q || t.description.toLowerCase().indexOf(q) !== -1 || t.category.toLowerCase().indexOf(q) !== -1);
      });
  }

  function txnResultsHTML() {
    var list = filteredTxns();
    var rows = list.map(function (t) {
      var sign = t.type === 'income' ? '+' : (t.type === 'move' ? '⇄' : '−');
      var cls = t.type === 'income' ? 'amount-in' : (t.type === 'expense' ? 'amount-out' : '');
      var typeLabel = t.type === 'income' ? 'Income' : (t.type === 'transfer' ? 'To goal' : (t.type === 'move' ? 'Transfer' : 'Expense'));
      /* Goal transfers and account top-ups are written by other screens,
         not by hand: they stay read-only here so the form can never
         rewrite their type. */
      var actions = (t.type === 'transfer' || t.type === 'move')
        ? '<span class="small muted">auto</span>'
        : '<button type="button" class="btn ghost small" data-edit-txn="' + t.id + '">Edit</button> ' +
          '<button type="button" class="btn danger small" data-delete-txn="' + t.id + '" aria-label="Delete ' + esc(t.description) + '">Delete</button>';
      return '<tr><td>' + esc(t.date) + '</td><td>' + esc(t.description) +
        (t.recurring ? ' <span class="recur" title="Recurring monthly">↻</span>' : '') + '</td>' +
        '<td><span class="tag">' + esc(t.category) + '</span></td><td>' + esc(accountName(t.account)) + '</td>' +
        '<td>' + typeLabel + '</td>' +
        '<td class="num ' + cls + '">' + sign + fmt(t.amount) + '</td>' +
        '<td class="num actions">' + actions + '</td></tr>';
    }).join('') || '<tr><td colspan="7" class="muted">No transactions match these filters.</td></tr>';
    var inc = sumType(list, 'income'), exp = sumType(list, 'expense'), tr = sumType(list, 'transfer');
    var totals = '<p class="small" style="margin:0 0 .8rem">Showing <strong>' + list.length + '</strong> · income <strong>' + fmt(inc) +
      '</strong> · expenses <strong>' + fmt(exp) + '</strong>' + (tr ? ' · to goals <strong>' + fmt(tr) + '</strong>' : '') +
      ' · net <strong>' + fmt(inc - exp - tr) + '</strong></p>';
    return totals + '<div style="overflow-x:auto"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Account</th><th>Type</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function catOptions(selected, withAll) {
    var opts = withAll ? '<option value="all">All categories</option>' : '';
    var all = HL.CATEGORIES.concat(['Income']);
    return opts + all.map(function (c) {
      return '<option value="' + esc(c) + '"' + (selected === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
  }
  function acctOptions(selected, withAll) {
    var opts = withAll ? '<option value="all">All accounts</option>' : '';
    return opts + state.accounts.map(function (a) {
      return '<option value="' + a.id + '"' + (selected === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>';
    }).join('');
  }
  function monthOptions(selected, withAll) {
    var opts = withAll ? '<option value="all"' + (selected === 'all' ? ' selected' : '') + '>All months</option>' : '';
    return opts + HL.MONTHS.map(function (m) {
      return '<option value="' + m.key + '"' + (selected === m.key ? ' selected' : '') + '>' + m.label + '</option>';
    }).join('');
  }

  function renderTransactions() {
    var editing = editingId ? state.transactions.find(function (t) { return t.id === editingId; }) : null;
    var f = editing || { date: TODAY.date, description: '', category: 'Groceries', type: 'expense', amount: '', account: 'bank', recurring: false };
    return '<div class="view-head"><h1>Transactions</h1><span class="pill">' + state.transactions.length + ' entries · Jun – Nov 2026</span></div>' +
      '<p class="lede">Every movement of money across all three accounts. Balances, budgets and reports all read from this one ledger.</p>' +
      '<section class="card" aria-label="Add or edit transaction"><h2>' + (editing ? 'Edit transaction' : 'Add a transaction') + '</h2>' +
      '<form id="txn-form" novalidate><div class="form-grid">' +
      '<div class="field"><label for="f-date">Date</label><input type="date" id="f-date" value="' + esc(f.date) + '" min="2026-06-01" max="2026-11-30" required></div>' +
      '<div class="field"><label for="f-desc">Description</label><input type="text" id="f-desc" placeholder="e.g. Weekly groceries" maxlength="80" value="' + esc(f.description) + '" required></div>' +
      '<div class="field"><label for="f-cat">Category</label><select id="f-cat">' + catOptions(f.category, false) + '</select></div>' +
      '<div class="field"><label for="f-type">Type</label><select id="f-type"><option value="expense"' + (f.type === 'expense' ? ' selected' : '') + '>Expense</option><option value="income"' + (f.type === 'income' ? ' selected' : '') + '>Income</option></select></div>' +
      '<div class="field"><label for="f-acct">Account</label><select id="f-acct">' + acctOptions(f.account, false) + '</select></div>' +
      '<div class="field"><label for="f-amount">Amount (USD)</label><input type="number" id="f-amount" min="0.01" step="0.01" placeholder="0.00" inputmode="decimal" value="' + (f.amount === '' ? '' : f.amount) + '" required></div>' +
      '</div><label class="checkline"><input type="checkbox" id="f-recur"' + (f.recurring ? ' checked' : '') + '> Repeats every month</label>' +
      '<div style="margin-top:.7rem"><button type="submit" class="btn">' + (editing ? 'Save changes' : 'Add transaction') + '</button> ' +
      (editing ? '<button type="button" class="btn ghost" data-cancel-edit>Cancel edit</button> ' : '') +
      '<span class="small muted" id="txn-msg" role="status"></span></div></form></section>' +
      '<section class="card" aria-label="Transaction list"><h2>Ledger</h2>' +
      '<div class="filters">' +
      '<label class="small">Search<input type="search" id="filter-q" placeholder="coffee, rent, netflix…" value="' + esc(txnFilter.q) + '" aria-label="Search transactions"></label>' +
      '<label class="small">Month<select id="filter-month">' + monthOptions(txnFilter.month, true) + '</select></label>' +
      '<label class="small">Category<select id="filter-cat">' + catOptions(txnFilter.category, true) + '</select></label>' +
      '<label class="small">Account<select id="filter-acct">' + acctOptions(txnFilter.account, true) + '</select></label>' +
      '<label class="small">Type<select id="filter-type"><option value="all"' + (txnFilter.type === 'all' ? ' selected' : '') + '>All types</option>' +
      '<option value="expense"' + (txnFilter.type === 'expense' ? ' selected' : '') + '>Expenses</option>' +
      '<option value="income"' + (txnFilter.type === 'income' ? ' selected' : '') + '>Income</option>' +
      '<option value="transfer"' + (txnFilter.type === 'transfer' ? ' selected' : '') + '>To goals</option>' +
      '<option value="move"' + (txnFilter.type === 'move' ? ' selected' : '') + '>Account transfers</option></select></label>' +
      '<button type="button" class="btn amber small" data-export-csv style="align-self:end">Export CSV</button>' +
      '</div><div id="txn-results">' + txnResultsHTML() + '</div></section>';
  }

  function csvCell(v) {
    v = String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function exportCSV() {
    var rows = [['date', 'description', 'category', 'account', 'type', 'amount', 'recurring']];
    filteredTxns().slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (t) {
      var acct = t.type === 'move' ? accountName(t.account) + ' -> ' + accountName(t.toAccount) : accountName(t.account);
      rows.push([t.date, t.description, t.category, acct, t.type, t.amount.toFixed(2), t.recurring ? 'yes' : 'no']);
    });
    download('homeledger-transactions.csv', rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n'), 'text/csv;charset=utf-8');
  }

  /* ---------- Bills ---------- */
  function billBadge(b) {
    if (b.payment) return '<span class="tag paid">Paid ' + shortDate(b.payment.date) + ' ✓</span>';
    var days = b.dueDay - TODAY.day;
    if (days < 0) return '<span class="tag overdue">Overdue ' + Math.abs(days) + 'd</span>';
    if (days === 0) return '<span class="tag due">Due today</span>';
    return '<span class="tag due">Due in ' + days + 'd</span>';
  }

  function renderBills() {
    var unpaid = state.bills.filter(function (b) { return !b.payment; });
    var paid = state.bills.filter(function (b) { return b.payment; });
    var unpaidTotal = unpaid.reduce(function (s, b) { return s + b.amount; }, 0);
    var paidTotal = paid.reduce(function (s, b) { return s + b.amount; }, 0);
    var monthlyTotal = unpaidTotal + paidTotal;
    var annualTotal = state.bills.reduce(function (s, b) { return s + b.amount * 12; }, 0);
    var next = unpaid.slice().sort(function (a, b) { return a.dueDay - b.dueDay; })[0];

    var rows = state.bills.slice().sort(function (a, b) { return a.dueDay - b.dueDay; }).map(function (b) {
      var controls = b.payment
        ? '<p class="small muted" style="margin:.2rem 0">Paid from ' + esc(accountName(b.payment.accountId)) + '</p>' +
          '<button type="button" class="btn ghost small" data-unpay-bill="' + b.id + '">Undo payment</button>'
        : '<div class="inline-form" style="justify-content:flex-end"><label class="small muted" for="pay-acct-' + b.id + '" style="margin:0">Pay from</label>' +
          '<select id="pay-acct-' + b.id + '" data-pay-acct="' + b.id + '" aria-label="Account to pay ' + esc(b.name) + ' from">' + acctOptions(b.accountId, false) + '</select>' +
          '<button type="button" class="btn small" data-pay-bill="' + b.id + '">Mark paid</button></div>';
      return '<div class="bill-row"><div><p class="bill-name">' + esc(b.name) + '</p>' +
        '<p class="bill-meta">' + esc(b.category) + ' · due Nov ' + b.dueDay + ' · ' + billBadge(b) + ' · ' + fmt(b.amount * 12) + ' a year</p></div>' +
        '<div style="text-align:right"><p class="bill-amount">' + fmt(b.amount) + '</p>' + controls + '</div></div>';
    }).join('');

    return '<div class="view-head"><h1>Bills</h1><span class="pill">' + unpaid.length + ' unpaid · ' + fmt(unpaidTotal) + ' left</span></div>' +
      '<p class="lede">Recurring household bills for November. Marking a bill paid records the date and the account it came from.</p>' +
      '<section class="summary" style="margin-bottom:1.25rem">' +
      '<div class="sum-card"><p class="label">Monthly bills total</p><p class="value">' + fmt(monthlyTotal) + '</p><p class="sub">' + state.bills.length + ' recurring bills</p></div>' +
      '<div class="sum-card warn"><p class="label">Still to pay</p><p class="value">' + fmt(unpaidTotal) + '</p><p class="sub">' + unpaid.length + ' bills unpaid</p></div>' +
      '<div class="sum-card"><p class="label">Already paid</p><p class="value">' + fmt(paidTotal) + '</p><p class="sub">' + paid.length + ' bills settled</p></div>' +
      '<div class="sum-card accent"><p class="label">Bills cost per year</p><p class="value">' + fmt(annualTotal) + '</p><p class="sub">' + (next ? 'next: ' + esc(next.name) + ', Nov ' + next.dueDay : 'all settled') + '</p></div></section>' +
      '<div id="bill-notice"></div>' +
      '<section class="card" aria-label="Bill list">' + rows + '</section>';
  }

  /* ---------- Goals ---------- */
  function goalProjection(g) {
    var remaining = Math.round((g.target - g.saved) * 100) / 100;
    if (remaining <= 0) return { done: true, text: 'Fully funded — nice work.' };
    if (!(g.monthly > 0)) return { text: 'No monthly contribution set — top it up whenever there is room.' };
    var months = Math.ceil(remaining / g.monthly);
    return {
      months: months,
      text: 'At ' + fmt(g.monthly) + ' a month, done in ' + months + ' month' + (months === 1 ? '' : 's') +
        ' — <strong>' + addMonthsLabel(CUR, months) + '</strong>.'
    };
  }

  function renderGoals() {
    var rows = state.goals.map(function (g) {
      var p = Math.min(100, Math.round(g.saved / g.target * 100));
      var proj = goalProjection(g);
      var C = (2 * Math.PI * 34).toFixed(1);
      return '<div class="goal-row"><div class="goal-head">' +
        '<svg class="ring" width="84" height="84" viewBox="0 0 84 84" role="img" aria-label="' + esc(g.name) + ': ' + p + ' percent funded">' +
        '<circle cx="42" cy="42" r="34" fill="none" stroke="#f3ecdd" stroke-width="9"/>' +
        '<circle cx="42" cy="42" r="34" fill="none" stroke="#2c6b4f" stroke-width="9" stroke-linecap="round" ' +
        'stroke-dasharray="' + (p / 100 * 213.6).toFixed(1) + ' ' + C + '" transform="rotate(-90 42 42)"/>' +
        '<text x="42" y="47" text-anchor="middle" font-size="15" font-weight="800" fill="#22302a">' + p + '%</text></svg>' +
        '<div><p class="goal-name">' + esc(g.name) + '</p>' +
        '<p class="goal-meta">' + esc(g.note) + ' · ' + fmt(g.saved) + ' of ' + fmt(g.target) + ' · ' + fmt(g.monthly) + ' / month</p>' +
        '<p class="goal-meta">' + proj.text + '</p></div></div>' +
        '<div style="text-align:right"><p class="bill-amount">' + fmt(Math.max(0, g.target - g.saved)) + ' to go</p></div>' +
        '<div class="goal-bar"><div class="bar" role="img" aria-label="' + esc(g.name) + ' progress"><i style="width:' + p + '%"></i></div>' +
        '<form class="inline-form" data-goal-form="' + g.id + '" style="margin-top:.6rem">' +
        '<label class="small muted" for="contrib-' + g.id + '" style="margin:0">Add contribution</label>' +
        '<input type="number" id="contrib-' + g.id + '" min="1" step="1" placeholder="$" inputmode="decimal" aria-label="Contribution amount for ' + esc(g.name) + '" required>' +
        '<select data-goal-acct="' + g.id + '" aria-label="Account to contribute from for ' + esc(g.name) + '">' + acctOptions('bank', false) + '</select>' +
        '<button type="submit" class="btn amber small">Add to goal</button></form></div></div>';
    }).join('');

    var totalSaved = state.goals.reduce(function (s, g) { return s + g.saved; }, 0);
    var totalTarget = state.goals.reduce(function (s, g) { return s + g.target; }, 0);

    return '<div class="view-head"><h1>Savings goals</h1><span class="pill">' + fmt(totalSaved) + ' saved of ' + fmt(totalTarget) + '</span></div>' +
      '<p class="lede">What the family is saving for, and when each goal lands at its current monthly contribution. Adding a contribution moves money out of the chosen account (a transfer, not spending) and brings the finish date closer.</p>' +
      '<div id="goal-notice"></div>' +
      '<section class="card" aria-label="Savings goals">' + rows + '</section>' +
      '<section class="card" aria-label="Saving tip"><h2>A small habit that works</h2>' +
      '<p style="margin:0">The Hartonos move money to goals on payday, not at month&rsquo;s end. The emergency fund gets $250 on the 1st of every month — that is how it reached ' + fmt(state.goals[0].saved) + ' without ever feeling like a sacrifice.</p></section>';
  }

  /* ---------- Reports ---------- */
  var reportMonth = CUR;

  function renderReports() {
    var byCat = spentByCategory(reportMonth);
    var spent = monthExpenses(reportMonth);
    var cats = HL.CATEGORIES.filter(function (c) { return byCat[c] > 0; })
      .sort(function (a, b) { return byCat[b] - byCat[a]; });
    var top = cats[0];
    var legend = cats.map(function (c) {
      return '<li><span class="dot" style="background:' + CAT_COLORS[c] + '"></span>' + esc(c) +
        '<span class="amt">' + fmt(byCat[c]) + ' · ' + Math.round(byCat[c] / spent * 100) + '%</span></li>';
    }).join('');

    /* Month-vs-month table (current vs previous month, per category). */
    var curBy = spentByCategory(CUR), prevBy = spentByCategory(PREV);
    var momRows = HL.CATEGORIES.map(function (c) {
      var d = curBy[c] - prevBy[c];
      var dp = prevBy[c] > 0 ? Math.round(d / prevBy[c] * 100) : null;
      var cls = d > 0 ? 'bad' : (d < 0 ? 'good' : '');
      return '<tr><td><span class="dot-inline" style="background:' + CAT_COLORS[c] + '"></span>' + esc(c) + '</td>' +
        '<td class="num">' + fmt(curBy[c]) + '</td><td class="num">' + fmt(prevBy[c]) + '</td>' +
        '<td class="num">' + (d > 0 ? '+' : '') + fmt(d) + '</td>' +
        '<td class="num"><span class="delta ' + cls + '">' + (dp === null ? 'new' : (dp > 0 ? '+' : '') + dp + '%') + '</span></td></tr>';
    }).join('');
    var totD = monthExpenses(CUR) - monthExpenses(PREV);
    momRows += '<tr class="total-row"><td>Total spending</td><td class="num">' + fmt(monthExpenses(CUR)) + '</td>' +
      '<td class="num">' + fmt(monthExpenses(PREV)) + '</td><td class="num">' + (totD > 0 ? '+' : '') + fmt(totD) + '</td>' +
      '<td class="num">' + (monthExpenses(PREV) > 0 ? Math.round(totD / monthExpenses(PREV) * 100) + '%' : '—') + '</td></tr>';

    /* Auto-generated insights, computed from the ledger. */
    var fastest = null;
    HL.CATEGORIES.forEach(function (c) {
      if (prevBy[c] >= 30) {
        var chg = (curBy[c] - prevBy[c]) / prevBy[c];
        if (!fastest || chg > fastest.chg) fastest = { cat: c, chg: chg, from: prevBy[c], to: curBy[c] };
      }
    });
    var bestSave = null;
    HL.MONTHS.forEach(function (m) {
      var r = savingsRate(m.key);
      if (!bestSave || r > bestSave.rate) bestSave = { label: m.label, rate: r };
    });
    var streak = 0;
    for (var i = HL.MONTHS.length - 1; i >= 0; i--) {
      if (monthIncome(HL.MONTHS[i].key) > monthExpenses(HL.MONTHS[i].key)) streak++; else break;
    }

    return '<div class="view-head"><h1>Reports</h1><span class="pill">June – November 2026</span></div>' +
      '<p class="lede">Six months of the ledger, cut several ways. Every chart and figure below is computed from the transactions themselves.</p>' +
      '<div class="grid-2">' +
      '<section class="card" aria-label="Spending by category"><h2>Spending by category</h2>' +
      '<label class="small">Month<select id="report-month">' + monthOptions(reportMonth, false) + '</select></label>' +
      '<canvas class="chart" id="chart-donut" width="640" height="360" role="img" aria-label="Donut chart of spending by category for ' + esc(monthLabel(reportMonth)) + (top ? '. Biggest category ' + esc(top) + ' at ' + fmt(byCat[top]) : '') + '."></canvas>' +
      '<ul class="legend">' + legend + '</ul></section>' +
      '<section class="card" aria-label="Income versus spending"><h2>Income vs spending — last 6 months</h2>' +
      '<canvas class="chart" id="chart-bars" width="640" height="360" role="img" aria-label="Grouped bar chart of income versus spending, June to November 2026."></canvas>' +
      '<p class="small muted" style="margin:.6rem 0 0"><span style="color:#2c6b4f">■</span> Income &nbsp; <span style="color:#d97706">■</span> Spending</p></section></div>' +
      '<section class="card" aria-label="Savings rate trend"><h2>Savings rate — last 6 months</h2>' +
      '<canvas class="chart" id="chart-line" width="980" height="300" role="img" aria-label="Line chart of the monthly savings rate, June to November 2026. Best month: ' + esc(bestSave.label) + ' at ' + Math.round(bestSave.rate * 100) + ' percent."></canvas>' +
      '<p class="small muted" style="margin:.6rem 0 0">Share of each month&rsquo;s income that was not spent. The dashed line is the 20% target.</p></section>' +
      '<section class="card" aria-label="Month versus month"><h2>November vs October, by category</h2>' +
      '<div style="overflow-x:auto"><table><thead><tr><th>Category</th><th class="num">November</th><th class="num">October</th><th class="num">Change</th><th class="num">Δ %</th></tr></thead><tbody>' + momRows + '</tbody></table></div></section>' +
      '<section class="card" aria-label="Insights"><h2>What the numbers say</h2>' +
      (fastest ? '<div class="insight"><span class="ico" aria-hidden="true">1</span><p><strong>' + esc(fastest.cat) + ' is the fastest-growing category</strong> — ' + (fastest.chg >= 0 ? 'up ' : 'down ') + Math.abs(Math.round(fastest.chg * 100)) + '% vs October (' + fmt(fastest.from) + ' → ' + fmt(fastest.to) + '). Worth a look before it becomes a habit.</p></div>' : '') +
      '<div class="insight"><span class="ico" aria-hidden="true">2</span><p><strong>' + esc(bestSave.label) + ' was the best saving month</strong> of the half-year, keeping ' + Math.round(bestSave.rate * 100) + '% of income. November is at ' + Math.round(savingsRate(CUR) * 100) + '%.</p></div>' +
      '<div class="insight"><span class="ico" aria-hidden="true">3</span><p><strong>' + streak + '-month saving streak.</strong> Income has beaten spending every month since June, and the household net position now stands at ' + fmt(netPosition()) + '.</p></div></section>';
  }

  /* ---------- Tools ---------- */
  var toolsMsg = null;

  function renderTools() {
    var msg = toolsMsg ? '<p class="notice' + (toolsMsg.err ? ' error' : '') + '">' + esc(toolsMsg.text) + '</p>' : '';
    toolsMsg = null;
    return '<div class="view-head"><h1>Tools</h1><span class="pill">Data &amp; backups</span></div>' +
      '<p class="lede">Your data never leaves this browser. Back it up before clearing site data, and restore it any time.</p>' + msg +
      '<section class="card" aria-label="Backup and restore"><h2>Back up &amp; restore</h2>' +
      '<p class="small muted" style="margin-top:0">Export downloads one JSON file with everything: accounts, all ' + state.transactions.length + ' transactions, budgets, bills and goals. Importing a backup replaces the current data.</p>' +
      '<div class="inline-form"><button type="button" class="btn" data-export-json>Export backup (JSON)</button>' +
      '<label class="btn ghost" for="import-file" style="margin:0">Import backup…</label>' +
      '<input type="file" id="import-file" accept=".json,application/json" class="visually-hidden"></div>' +
      '<p class="small muted">Import checks the file&rsquo;s shape first — a file that is not a HomeLedger backup changes nothing.</p></section>' +
      '<section class="card" aria-label="Sample data"><h2>Sample data</h2>' +
      '<p class="small muted" style="margin-top:0">Start over with the original Hartono family sample: three accounts, six months of transactions (June – November 2026), ten bills and four goals.</p>' +
      '<button type="button" class="btn danger" data-reset-seed>Reset to sample data</button></section>' +
      '<section class="card" aria-label="About this data"><h2>About this data</h2>' +
      '<table><tbody>' +
      '<tr><td>Transactions</td><td class="num">' + state.transactions.length + '</td></tr>' +
      '<tr><td>Accounts</td><td class="num">' + state.accounts.length + '</td></tr>' +
      '<tr><td>Net position</td><td class="num">' + fmt(netPosition()) + '</td></tr>' +
      '<tr><td>Storage</td><td class="num">this browser only (localStorage)</td></tr>' +
      '</tbody></table></section>';
  }

  /* ---------- Charts (hand-drawn canvas) ---------- */
  var FONT = '-apple-system, "Segoe UI", Roboto, sans-serif';

  function drawDonut(monthKey) {
    var cv = document.getElementById('chart-donut');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var byCat = spentByCategory(monthKey);
    var spent = monthExpenses(monthKey);
    var m = HL.MONTHS.find(function (x) { return x.key === monthKey; });
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!(spent > 0)) {
      ctx.fillStyle = '#5b6b62'; ctx.font = '600 15px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText('No spending recorded this month', cv.width / 2, cv.height / 2);
      return;
    }
    var cats = HL.CATEGORIES.filter(function (c) { return byCat[c] > 0; });
    var cx = 215, cy = 180, r = 125, inner = 76;
    var start = -Math.PI / 2;
    ctx.font = '600 13px ' + FONT;
    cats.forEach(function (c) {
      var frac = byCat[c] / spent;
      var end = start + frac * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = CAT_COLORS[c];
      ctx.fill();
      if (frac >= 0.05) {
        var mid = (start + end) / 2;
        ctx.fillStyle = '#22302a';
        ctx.textAlign = 'center';
        ctx.fillText(Math.round(frac * 100) + '%', cx + Math.cos(mid) * (r + 24), cy + Math.sin(mid) * (r + 24) + 4);
      }
      start = end;
    });
    ctx.beginPath();
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.fillStyle = '#22302a';
    ctx.textAlign = 'center';
    ctx.font = '800 26px ' + FONT;
    ctx.fillText(money.format(spent), cx, cy - 2);
    ctx.font = '600 13px ' + FONT;
    ctx.fillStyle = '#5b6b62';
    ctx.fillText('spent in ' + (m ? m.short : monthKey), cx, cy + 20);
  }

  function drawBars() {
    var cv = document.getElementById('chart-bars');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var hist = HL.MONTHS.map(function (m) {
      return { short: m.short, income: monthIncome(m.key), spent: monthExpenses(m.key) };
    });
    var max = 0;
    hist.forEach(function (h) { max = Math.max(max, h.income, h.spent); });
    max = Math.ceil(max / 1000) * 1000 || 1000;
    var W = cv.width, H = cv.height, padL = 52, padB = 34, padT = 18;
    var plotW = W - padL - 16, plotH = H - padT - padB;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = '#8a978d';
    ctx.textAlign = 'right';
    for (var g = 0; g <= 4; g++) {
      var y = padT + plotH - (plotH * g / 4);
      ctx.strokeStyle = '#e5dcc9';
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - 16, y); ctx.stroke();
      ctx.fillText('$' + Math.round(max * g / 4).toLocaleString('en-US'), padL - 8, y + 4);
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
      ctx.font = '600 13px ' + FONT;
      ctx.fillText(h.short, padL + i * slot + slot / 2, H - 10);
      ctx.font = '11px ' + FONT;
      ctx.fillStyle = '#5b6b62';
      ctx.fillText('$' + Math.round(h.income / 100) / 10 + 'k', x0 + bw / 2, padT + plotH - ih - 6);
    });
  }

  var flowHit = [];
  function drawFlow() {
    var cv = document.getElementById('chart-flow');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var data = HL.MONTHS.map(function (m) {
      var inc = monthIncome(m.key), exp = monthExpenses(m.key);
      return { short: m.short, label: m.label, income: inc, spent: exp, net: inc - exp };
    });
    var maxAbs = 0;
    data.forEach(function (d) { maxAbs = Math.max(maxAbs, Math.abs(d.net)); });
    maxAbs = Math.ceil(maxAbs / 500) * 500 || 500;
    var W = cv.width, H = cv.height, padL = 56, padB = 32, padT = 22;
    var plotW = W - padL - 14, plotH = H - padT - padB;
    var zeroY = padT + plotH / 2;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '12px ' + FONT;
    [-1, -0.5, 0, 0.5, 1].forEach(function (f) {
      var y = zeroY - f * (plotH / 2);
      ctx.strokeStyle = f === 0 ? '#c9bfa8' : '#e5dcc9';
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - 14, y); ctx.stroke();
      ctx.fillStyle = '#8a978d';
      ctx.textAlign = 'right';
      ctx.fillText((f < 0 ? '−$' : '$') + Math.abs(Math.round(maxAbs * f)).toLocaleString('en-US'), padL - 8, y + 4);
    });
    flowHit = [];
    var slot = plotW / data.length;
    data.forEach(function (d, i) {
      var bw = slot * 0.52;
      var x = padL + i * slot + (slot - bw) / 2;
      var h = Math.abs(d.net) / maxAbs * (plotH / 2);
      var y = d.net >= 0 ? zeroY - h : zeroY;
      ctx.fillStyle = d.net >= 0 ? '#2c6b4f' : '#b3382e';
      ctx.fillRect(x, y, bw, h);
      ctx.fillStyle = '#22302a';
      ctx.textAlign = 'center';
      ctx.font = '700 12px ' + FONT;
      ctx.fillText((d.net >= 0 ? '+' : '−') + '$' + Math.abs(Math.round(d.net)).toLocaleString('en-US'),
        x + bw / 2, d.net >= 0 ? y - 7 : y + h + 15);
      ctx.font = '600 13px ' + FONT;
      ctx.fillStyle = '#5b6b62';
      ctx.fillText(d.short, x + bw / 2, H - 8);
      flowHit.push({ x: x, y: Math.min(y, zeroY), w: bw, h: Math.max(h, Math.abs(zeroY - y) + h), d: d });
    });
  }

  function attachFlowTooltip() {
    var cv = document.getElementById('chart-flow');
    var tip = document.getElementById('chart-tip');
    if (!cv || !tip) return;
    cv.addEventListener('mousemove', function (e) {
      var rect = cv.getBoundingClientRect();
      var sx = cv.width / rect.width, sy = cv.height / rect.height;
      var px = (e.clientX - rect.left) * sx, py = (e.clientY - rect.top) * sy;
      var hit = null;
      flowHit.forEach(function (b) {
        if (px >= b.x - 6 && px <= b.x + b.w + 6 && py >= 10 && py <= cv.height - 30) hit = b;
      });
      if (!hit) { tip.hidden = true; return; }
      tip.innerHTML = '<strong>' + esc(hit.d.label) + '</strong><br>Income ' + fmt(hit.d.income) +
        '<br>Spending ' + fmt(hit.d.spent) + '<br>Net <strong>' + (hit.d.net >= 0 ? '+' : '−') + fmt(Math.abs(hit.d.net)) + '</strong>';
      tip.hidden = false;
      var tx = (hit.x + hit.w / 2) / sx;
      tip.style.left = Math.max(4, Math.min(rect.width - 170, tx - 80)) + 'px';
      tip.style.top = '6px';
    });
    cv.addEventListener('mouseleave', function () { tip.hidden = true; });
  }

  function drawLine() {
    var cv = document.getElementById('chart-line');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var data = HL.MONTHS.map(function (m) { return { short: m.short, rate: savingsRate(m.key) }; });
    var maxRate = Math.max(0.3, Math.ceil(Math.max.apply(null, data.map(function (d) { return d.rate; })) * 10) / 10);
    var W = cv.width, H = cv.height, padL = 48, padB = 32, padT = 20;
    var plotW = W - padL - 20, plotH = H - padT - padB;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '12px ' + FONT;
    for (var g = 0; g <= 4; g++) {
      var frac = g / 4;
      var y = padT + plotH - plotH * frac;
      ctx.strokeStyle = '#e5dcc9';
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - 20, y); ctx.stroke();
      ctx.fillStyle = '#8a978d';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(maxRate * frac * 100) + '%', padL - 8, y + 4);
    }
    /* 20% target, dashed */
    var ty = padT + plotH - (0.2 / maxRate) * plotH;
    ctx.strokeStyle = '#d97706';
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(padL, ty); ctx.lineTo(W - 20, ty); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#92400e';
    ctx.textAlign = 'left';
    ctx.fillText('target 20%', padL + 6, ty - 6);
    var pts = data.map(function (d, i) {
      return { x: padL + (plotW * (i + 0.5)) / data.length, y: padT + plotH - (d.rate / maxRate) * plotH, d: d };
    });
    ctx.beginPath();
    pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.strokeStyle = '#2c6b4f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineWidth = 1;
    pts.forEach(function (p) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#2c6b4f';
      ctx.fill();
      ctx.fillStyle = '#22302a';
      ctx.font = '700 12px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(p.d.rate * 100) + '%', p.x, p.y - 12);
      ctx.font = '600 13px ' + FONT;
      ctx.fillStyle = '#5b6b62';
      ctx.fillText(p.d.short, p.x, H - 8);
    });
  }

  /* ---------- router & events ---------- */
  var VIEWS = {
    dashboard: renderDashboard,
    budget: renderBudget,
    transactions: renderTransactions,
    bills: renderBills,
    goals: renderGoals,
    reports: renderReports,
    tools: renderTools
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
    if (v === 'dashboard') { drawFlow(); attachFlowTooltip(); }
    if (v === 'reports') { drawDonut(reportMonth); drawBars(); drawLine(); }
    document.title = 'HomeLedger — ' + v.charAt(0).toUpperCase() + v.slice(1);
  }

  viewEl.addEventListener('submit', function (e) {
    if (e.target.id === 'txn-form') {
      e.preventDefault();
      var date = document.getElementById('f-date').value;
      var desc = document.getElementById('f-desc').value.trim();
      var cat = document.getElementById('f-cat').value;
      var type = document.getElementById('f-type').value;
      var acct = document.getElementById('f-acct').value;
      var amt = parseFloat(document.getElementById('f-amount').value);
      var recur = document.getElementById('f-recur').checked;
      if (!date || !desc || !(amt > 0)) {
        var m0 = document.getElementById('txn-msg');
        if (m0) m0.textContent = 'Please fill in the date, description and an amount over $0.';
        return;
      }
      var wasEdit = !!editingId;
      if (editingId) {
        var t = state.transactions.find(function (x) { return x.id === editingId; });
        if (t) {
          t.date = date; t.description = desc; t.category = cat; t.type = type;
          t.account = acct; t.amount = Math.round(amt * 100) / 100; t.recurring = recur;
        }
        editingId = null;
      } else {
        state.transactions.push({
          id: uid('t'), date: date, description: desc, category: cat, type: type,
          amount: Math.round(amt * 100) / 100, account: acct, recurring: recur
        });
      }
      save();
      render();
      var m2 = document.getElementById('txn-msg');
      if (m2) m2.textContent = (wasEdit ? 'Saved changes to “' : 'Added “') + desc + '” — ' + fmt(amt) + '.';
      return;
    }
    var goalForm = e.target.closest('[data-goal-form]');
    if (goalForm) {
      e.preventDefault();
      var gid = goalForm.getAttribute('data-goal-form');
      var input = goalForm.querySelector('input[type="number"]');
      var acctSel = goalForm.querySelector('[data-goal-acct]');
      var acct = acctSel ? acctSel.value : 'bank';
      var val = parseFloat(input.value);
      var goal = state.goals.find(function (g) { return g.id === gid; });
      if (!goal || !(val > 0)) {
        notice(document.getElementById('goal-notice'), 'Enter a contribution over $0.', true);
        return;
      }
      if (val > accountBalance(acct)) {
        notice(document.getElementById('goal-notice'),
          'That is more than the ' + accountName(acct) + ' balance (' + fmt(accountBalance(acct)) + '). Add a smaller amount.', true);
        return;
      }
      goal.saved = Math.round((goal.saved + val) * 100) / 100;
      state.transactions.push({
        id: uid('t'), date: TODAY.date, description: 'Contribution — ' + goal.name,
        category: 'Goal savings', type: 'transfer', amount: Math.round(val * 100) / 100,
        account: acct, recurring: false
      });
      save();
      render();
      var proj = goalProjection(goal);
      notice(document.getElementById('goal-notice'),
        'Added ' + fmt(val) + ' to “' + goal.name + '” from ' + accountName(acct) + '. Now at ' +
        fmt(goal.saved) + ' of ' + fmt(goal.target) + '. ' + proj.text.replace(/<[^>]+>/g, ''));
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
    var tog = e.target.closest('[data-toggle-cat]');
    if (tog) {
      var c2 = tog.getAttribute('data-toggle-cat');
      expandedCats[c2] = !expandedCats[c2];
      render();
      return;
    }
    var pay = e.target.closest('[data-pay-bill]');
    if (pay) {
      var bill = state.bills.find(function (b) { return b.id === pay.getAttribute('data-pay-bill'); });
      var sel = document.querySelector('[data-pay-acct="' + bill.id + '"]');
      if (bill) {
        bill.payment = { date: TODAY.date, accountId: sel ? sel.value : bill.accountId };
        save();
        render();
        notice(document.getElementById('bill-notice'),
          bill.name + ' marked paid — ' + fmt(bill.amount) + ' from ' + accountName(bill.payment.accountId) + ' on ' + shortDate(TODAY.date) + '.');
      }
      return;
    }
    var unpay = e.target.closest('[data-unpay-bill]');
    if (unpay) {
      var b2 = state.bills.find(function (b) { return b.id === unpay.getAttribute('data-unpay-bill'); });
      if (b2) {
        b2.payment = null;
        save();
        render();
        notice(document.getElementById('bill-notice'), b2.name + ' is unpaid again.');
      }
      return;
    }
    var edit = e.target.closest('[data-edit-txn]');
    if (edit) {
      editingId = edit.getAttribute('data-edit-txn');
      render();
      var form = document.getElementById('txn-form');
      if (form) {
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var d = document.getElementById('f-desc');
        if (d) d.focus();
      }
      return;
    }
    if (e.target.closest('[data-cancel-edit]')) { editingId = null; render(); return; }
    var del = e.target.closest('[data-delete-txn]');
    if (del) {
      var id = del.getAttribute('data-delete-txn');
      if (editingId === id) editingId = null;
      state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
      save();
      render();
      return;
    }
    if (e.target.closest('[data-export-csv]')) { exportCSV(); return; }
    if (e.target.closest('[data-export-json]')) {
      download('homeledger-backup.json', JSON.stringify(state, null, 2), 'application/json');
      return;
    }
    if (e.target.closest('[data-reset-seed]')) {
      if (window.confirm('Reset to the June – November 2026 sample data? Your changes will be lost.')) {
        state = HL.reset();
        editingId = null;
        txnFilter = { q: '', month: CUR, category: 'all', account: 'all', type: 'all' };
        toolsMsg = { text: 'Sample data restored.' };
        render();
      }
    }
  });

  viewEl.addEventListener('change', function (e) {
    if (e.target.id === 'filter-cat') { txnFilter.category = e.target.value; render(); }
    if (e.target.id === 'filter-type') { txnFilter.type = e.target.value; render(); }
    if (e.target.id === 'filter-month') { txnFilter.month = e.target.value; render(); }
    if (e.target.id === 'filter-acct') { txnFilter.account = e.target.value; render(); }
    if (e.target.id === 'report-month') { reportMonth = e.target.value; render(); }
    if (e.target.id === 'import-file') {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var obj = JSON.parse(String(reader.result));
          if (!obj || !Array.isArray(obj.transactions) || !Array.isArray(obj.accounts) ||
              !obj.budgets || !Array.isArray(obj.bills) || !Array.isArray(obj.goals)) {
            throw new Error('not a HomeLedger backup');
          }
          state = obj;
          save();
          editingId = null;
          toolsMsg = { text: 'Backup restored — ' + obj.transactions.length + ' transactions loaded.' };
        } catch (err) {
          toolsMsg = { text: 'That file is not a HomeLedger backup — nothing was changed.', err: true };
        }
        render(); /* the import control only exists on the Tools view */
      };
      reader.readAsText(file);
    }
  });

  viewEl.addEventListener('input', function (e) {
    if (e.target.id === 'filter-q') {
      txnFilter.q = e.target.value;
      var wrap = document.getElementById('txn-results');
      if (wrap) wrap.innerHTML = txnResultsHTML(); /* refresh list only, keep focus in the search box */
    }
  });

  document.getElementById('reset-data').addEventListener('click', function () {
    if (window.confirm('Reset to the June – November 2026 sample data? Your changes will be lost.')) {
      state = HL.reset();
      editingId = null;
      txnFilter = { q: '', month: CUR, category: 'all', account: 'all', type: 'all' };
      render();
    }
  });

  window.addEventListener('hashchange', render);
  render();
})();
