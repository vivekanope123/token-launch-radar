// Token Radar dashboard, radar-3. Reads window.RADAR (written beside
// dashboard/ by main.ts) and renders the ranked board, filters, a
// per-protocol detail view with the model's own inputs and the protocol's
// costed farm verdict, and the live-token view. No network: every byte
// shown is in data.js.
//
// The radar-3 model in one paragraph, because the cover leads with it:
// value-if-launched comes from a Huber size curve fitted on the 128
// protocols whose token already trades (log10 market cap on log10 TVL);
// peer token odds come from a logistic model of which protocols have a
// token, each term kept only because it improved both held-out splits on
// AUC and Brier; rank is value x odds; every row carries a bootstrap
// rank range and a farm verdict costed in net dollars per hour against
// the T-bill hurdle. The page recomputes each row from the snapshot
// figures and the fitted evidence, so the page's code and the board's
// data are visibly the same arithmetic.
(function () {
  'use strict';
  var DATA = window.RADAR;
  if (!DATA) return;
  var EV = DATA.evidence;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };
  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) { if (n === null || n === undefined || !isFinite(n)) return 'n/a'; return (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function fmtOdds(n) { if (n === null || n === undefined || !isFinite(n)) return 'n/a'; return (n * 100).toFixed(1) + '%'; }
  function fmtAge(d) { if (d === null || d === undefined) return 'unknown'; if (d >= 365) return (d / 365).toFixed(1) + 'y'; return Math.max(0, Math.round(d)) + 'd'; }
  function sig(z) { return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z)))); }
  // The radar-3 model in one function: the page recomputes a row from the
  // snapshot figures and the fitted evidence, and checks the number
  // board.json carries, so the page's code and the board's data agree.
  function expectedOf(row) {
    var curve = EV.size_curve;
    var value = Math.pow(10, curve.intercept + curve.slope * Math.log10(Math.max(1, row.tvl_usd)));
    var odds = EV.odds;
    var age = row.age_days === null || row.age_days === undefined ? 365 : row.age_days;
    var feats = [
      Math.log10(Math.max(1, row.tvl_usd)),
      Math.log10(1 + age),
      Math.log10(Math.max(1, (row.chains || []).length)),
      Math.min(150, Math.max(-50, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d)) / 100
    ];
    var z = odds.weights[0];
    for (var j = 0; j < feats.length; j++) z += odds.weights[j + 1] * ((feats[j] - odds.means[j]) / odds.sds[j]);
    var p = sig(z);
    return { value: value, odds: p, expected: value * p };
  }
  // The costed farm verdict, recomputed here from the same rule main.ts
  // uses: gas plus the T-bill return the locked capital would have earned,
  // against the expected value to one farmer.
  function farmEcon(row) {
    var capital = row.tvl_usd >= 5e9 ? 250 : row.tvl_usd >= 1e9 ? 150 : row.tvl_usd >= 1e8 ? 100 : 50;
    var age = row.age_days;
    var hold = age === null || age === undefined ? 30 : age < 180 ? 60 : age < 365 ? 45 : 30;
    var weeks = Math.max(1, Math.round(hold / 7));
    var gas = 3 + (capital >= 150 ? 8 : 4) + 3 + 2 * weeks + 3;
    var opp = (capital * EV.tbill_rate * hold) / 365;
    var cost = gas + opp;
    var hours = (5 + 15 + 10 + 10 * weeks + 10 + 15) / 60;
    var expectedFarmer = row.implied_value_usd * EV.farmer_share;
    var net = expectedFarmer - cost;
    var netPerHour = net / hours;
    var verdict = netPerHour >= EV.farm_threshold_usd_per_hour ? 'FARM' : netPerHour >= 0 ? 'WATCH' : 'SKIP';
    return { capital: capital, hold: hold, gas: gas, opp: opp, cost: cost, hours: hours, expectedFarmer: expectedFarmer, net: net, netPerHour: netPerHour, verdict: verdict };
  }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }
  // Farm plan: the same derivation main.ts writes to board.json — category,
  // chains, TVL and age decide the action, the capital, the hold and every
  // cost and time. No name is special-cased.
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) { if (p.tvl_usd >= 5e9) return 250; if (p.tvl_usd >= 1e9) return 150; if (p.tvl_usd >= 1e8) return 100; return 50; }
  function holdDaysFor(age) { if (age === null || age === undefined) return 30; if (age < 180) return 60; if (age < 365) return 45; return 30; }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase(); var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open, so the protocol records a lender.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ' and keep the position open through at least one fee cycle.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ', then use the bridged funds in its app instead of bridging straight back.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the receipt token in the same wallet.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ', open one small hedged position, and close it only after a week.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + ', then settle it rather than leaving the funds idle.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the vault shares in the same wallet.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + ' and hold it for the full qualifying window.';
    if (c.indexOf('rwa') >= 0) return "Mint $" + capital + " of the protocol's yield asset on " + chain + ' and hold it, so the position is visible on-chain.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy active for the full term.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open, so the protocol records a real user.';
  }
  function secondActionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0) return 'Borrow a small amount against the supplied USDC on ' + chain + ', then repay it in full within the same week.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0) return "Swap a small amount through " + p.name + "'s main pool on " + chain + ' once a week, in a separate transaction from the deposit.';
    if (c.indexOf('bridge') >= 0) return 'Use the bridged funds in a second app on ' + chain + ' once, so the bridge is not a single round trip.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Restake the receipt token once, if ' + p.name + ' offers it, and keep the new receipt in the same wallet.';
    return 'Use ' + p.name + ' a second way on ' + chain + ' — a swap, a vote, or a second deposit — so the wallet shows more than one action.';
  }
  function stepText(step) { var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.'; if (s.length > 600) s = s.slice(0, 596) + '...'; return s; }
  function farmSteps(p) {
    var chain = chainOf(p); var capital = capitalFor(p); var hold = holdDaysFor(p.age_days);
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline on paper.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      { text: secondActionFor(p, capital, chain), cost: 'about $3 of gas', time: '10 minutes' },
      { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, and never do them all in one day.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot, and do not withdraw early.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: "Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes, never from a link in a chat or email.", cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log, then unwind the position in two steps so you can repeat it later.', cost: 'nothing but the log, plus about $3 of gas to unwind', time: '5 minutes to log, 10 minutes to unwind' }
    ].map(stepText);
  }
  function readHash() {
    var hash = window.location.hash.replace(/^#/, ''); if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && !(r.chains || []).includes(state.chain)) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    return list.slice().sort(function (a, b) {
      var av, bv, key = state.sort;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'odds') { av = a.token_odds; bv = b.token_odds; }
      else if (key === 'net') { av = a.farm_net_per_hour_usd; bv = b.farm_net_per_hour_usd; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir; if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { text: 'Token Radar' })),
      el('div', { class: 'top-meta' }, el('span', { text: 'Snapshot ' + DATA.as_of }), el('span', { text: 'DefiLlama protocol index' }), el('span', { text: DATA.model_version + ' model' })));
  }
  function verdictCounts() {
    var c = { FARM: 0, WATCH: 0, SKIP: 0 };
    DATA.rows.forEach(function (r) { if (c[r.farm_verdict] !== undefined) c[r.farm_verdict]++; });
    return c;
  }
  function lede() {
    var top = DATA.rows[0];
    var curve = EV.size_curve;
    var odds = EV.odds;
    var vc = verdictCounts();
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: 'Value x odds, fitted — not guessed' }),
        el('p', { text: 'Implied value is value-if-launched times peer token odds. The size curve is a Huber fit on the ' + curve.n + ' protocols whose token already trades: log10(market cap) = ' + curve.intercept + ' + ' + curve.slope + ' x log10(TVL), held-out error ' + curve.heldout_mae[0] + ' / ' + curve.heldout_mae[1] + ' (log10). Peer odds are a logistic model on log TVL, log age, log chains and growth: held-out AUC ' + odds.heldout_auc[0] + ' / ' + odds.heldout_auc[1] + ', Brier ' + odds.heldout_brier[0] + ' / ' + odds.heldout_brier[1] + ' against a base-rate Brier of ' + odds.constant_brier[0] + ' / ' + odds.constant_brier[1] + '. Growth, age, chains and category each failed the value model two held-out tests and were dropped; every odds term passed both. Top of the board: ' + (top ? top.name + ' at ' + fmtUsd(top.implied_value_usd) + ' expected value.' : '') + ' Implied value is a model, not a promise, and "no token" means the snapshot records no token.' })),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token rows scored' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Farm verdicts' }), el('b', { text: vc.FARM + ' farm / ' + vc.WATCH + ' watch / ' + vc.SKIP + ' skip' })),
        el('div', { class: 'fact' }, el('span', { text: 'Bootstrap rank ranges' }), el('b', { text: EV.bootstrap_reps + ' resamples' }))));
  }
  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.flatMap(function (r) { return r.chains || []; }))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var select = el('select', { id: 'category', 'aria-label': 'Filter by category' }, el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); }));
    select.addEventListener('change', function () { state.category = select.value; writeHash(); render(); });
    var chainSel = el('select', { id: 'chain', 'aria-label': 'Filter by chain' }, el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null }); }));
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); render(); });
    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { state.tab = 'live'; render(); } });
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), select),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSel),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Token status' }), el('div', { class: 'tabs' }, pre, live)),
      el('span', { class: 'count', text: state.tab === 'pre-token' ? rows().length + ' rows shown' : DATA.live.length + ' live-token protocols' }));
  }
  function sortHeader(key, label) {
    return el('th', { scope: 'col' }, el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } }, label, state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null));
  }
  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) return el('div', { class: 'panel' }, el('div', { class: 'empty' },
      el('h2', { text: 'No protocol matches that filter' }),
      el('p', { text: 'Clear the search or pick another category to see the board again.' }),
      el('button', { type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; writeHash(); render(); } })));
    var max = list[0].implied_value_usd || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var verdictClass = r.farm_verdict === 'FARM' ? 'farm' : r.farm_verdict === 'WATCH' ? 'watch' : 'skip';
      tbody.appendChild(el('tr', { 'data-selected': state.selected === r.slug ? 'true' : 'false', tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } } },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: fmtPct(r.change_7d) }),
        el('td', null, el('div', { class: 'implied' }, el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })), el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) }))),
        el('td', { class: 'num', text: fmtOdds(r.token_odds) }),
        el('td', { class: 'num', text: r.rank_lo + '–' + r.rank_hi }),
        el('td', null, el('span', { class: 'verdict ' + verdictClass, text: r.farm_verdict + ' ' + (r.farm_net_per_hour_usd >= 0 ? '+' : '') + '$' + r.farm_net_per_hour_usd + '/h' }))));
    });
    return el('div', { class: 'panel' }, el('div', { class: 'table-wrap' }, el('table', null,
      el('caption', { class: 'sub', text: 'Pre-token protocols, largest expected value first: value-if-launched times peer token odds. Select a row for its model, rank range and costed farm verdict.' }),
      el('thead', null, el('tr', null, sortHeader('implied', 'Rank'), sortHeader('name', 'Protocol'), sortHeader('tvl', 'TVL'), sortHeader('growth', '7d'), sortHeader('implied', 'Implied value'), sortHeader('odds', 'Token odds'), el('th', { scope: 'col', text: 'Rank range' }), sortHeader('net', 'Farm verdict'))),
      tbody)));
  }
  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', { class: 'num', text: 'live' }),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', null, el('span', { class: 'status live', text: 'already trades' }))));
    });
    return el('div', { class: 'panel' }, el('div', { class: 'table-wrap' }, el('table', null,
      el('caption', { class: 'sub', text: 'Token live: these protocols already trade, so their market cap is a fact, not a model. They are set aside from the pre-token ranking.' }),
      el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'Token' }))),
      tbody)));
  }
  function modelPanel() {
    var curve = EV.size_curve;
    var odds = EV.odds;
    var dropped = EV.dropped_value_terms.map(function (d) { return d.term + ' (held-out ' + d.parity_mae + ' / ' + d.mod5_mae + ' vs base ' + d.base_parity_mae + ' / ' + d.base_mod5_mae + ')'; }).join('; ');
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', { class: 'sub', text: 'Every row is scored by the same fitted functions of the snapshot figures. No protocol name is special-cased, and no row is hand-picked.' }),
      el('div', { class: 'formula' }, 'value-if-launched = 10 ^ (' + curve.intercept + ' + ' + curve.slope + ' x log10(tvl_usd))'),
      el('div', { class: 'formula' }, 'token odds = logistic(log TVL, log age, log chains, 7d growth)'),
      el('div', { class: 'formula' }, 'implied value = value-if-launched x token odds'),
      el('ol', null,
        el('li', { text: 'Value: a Huber size curve on the ' + curve.n + ' protocols whose token already trades (residual SD ' + curve.resid_sd + ' in log10). Held-out MAE ' + curve.heldout_mae[0] + ' / ' + curve.heldout_mae[1] + '.' }),
        el('li', { text: 'Dropped from the value model — each failed to improve held-out error on both splits: ' + dropped + '.' }),
        el('li', { text: 'Odds: peer odds, the share of similar protocols that have a token. Held-out AUC ' + odds.heldout_auc[0] + ' / ' + odds.heldout_auc[1] + ', Brier ' + odds.heldout_brier[0] + ' / ' + odds.heldout_brier[1] + ' against a base-rate Brier of ' + odds.constant_brier[0] + ' / ' + odds.constant_brier[1] + '. This is a peer benchmark, not a prediction of whether or when a token is issued.' }),
        el('li', { text: 'Rank range: the 5th–95th percentile of the row\'s rank across ' + EV.bootstrap_reps + ' bootstrap resamples that refit both models.' }),
        el('li', { text: 'Farm verdict: gas plus the T-bill return (' + (EV.tbill_rate * 100) + '% a year) the locked capital would have earned, against the expected value to one farmer — ' + (EV.airdrop_pool_share * 100) + '% of implied value shared by about ' + EV.typical_farmers + ' farmers. FARM at $' + EV.farm_threshold_usd_per_hour + ' or more net per active hour, WATCH at $0 or more, SKIP below $0.' }),
        el('li', { text: '"No token" means the snapshot records no token, never that the protocol has none.' })));
  }
  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });
  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug; writeHash(); dialog.textContent = '';
    var steps = farmSteps(row);
    var recomputed = expectedOf(row);
    var econ = farmEcon(row);
    var verdictClass = row.farm_verdict === 'FARM' ? 'farm' : row.farm_verdict === 'WATCH' ? 'watch' : 'skip';
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null, el('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + ' (bootstrap range ' + row.rank_lo + '–' + row.rank_hi + ')' }), el('h2', { id: 'detail-title', text: row.name }), el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') })),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied value = value-if-launched x peer token odds' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Seven-day growth' }), el('b', { class: 'num', text: fmtPct(row.change_7d) })),
        el('div', null, el('span', { text: 'Age with no token' }), el('b', { class: 'num', text: fmtAge(row.age_days) })),
        el('div', null, el('span', { text: 'Chains' }), el('b', { class: 'num', text: String((row.chains || []).length) })),
        el('div', null, el('span', { text: 'Value if launched' }), el('b', { class: 'num', text: fmtUsd(row.value_if_launched_usd) })),
        el('div', null, el('span', { text: 'Peer token odds' }), el('b', { class: 'num', text: fmtOdds(row.token_odds) })),
        el('div', null, el('span', { text: 'Implied value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) })),
        el('div', null, el('span', { text: 'Bootstrap rank range' }), el('b', { class: 'num', text: row.rank_lo + '–' + row.rank_hi }))),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the same functions score every protocol. The page recomputes this row as ' + fmtUsd(Math.round(recomputed.expected)) + (Math.round(recomputed.expected) === row.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' Peer odds are a benchmark across similar protocols, not a prediction of whether or when this one issues a token. This is an estimate, not a price, and "no token" means the snapshot records no token.' })));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm verdict — ' + row.farm_verdict }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'Expected value to one farmer' }), el('b', { class: 'num', text: fmtUsd(econ.expectedFarmer) })),
        el('div', null, el('span', { text: 'Gas to farm' }), el('b', { class: 'num', text: '$' + econ.gas.toFixed(2) })),
        el('div', null, el('span', { text: 'T-bill return on $' + econ.capital + ' for ' + econ.hold + ' days' }), el('b', { class: 'num', text: '$' + econ.opp.toFixed(2) })),
        el('div', null, el('span', { text: 'Total cost' }), el('b', { class: 'num', text: '$' + econ.cost.toFixed(2) })),
        el('div', null, el('span', { text: 'Active hours' }), el('b', { class: 'num', text: econ.hours.toFixed(1) + ' h' })),
        el('div', null, el('span', { text: 'Net per active hour' }), el('b', { class: 'num', text: (econ.netPerHour >= 0 ? '+' : '') + '$' + econ.netPerHour.toFixed(2) + '/h' }))),
      el('p', { class: 'sub', text: 'Verdict ' + row.farm_verdict + ': ' + (row.farm_verdict === 'FARM' ? 'farming beats parking the capital in T-bills and pays at least $' + EV.farm_threshold_usd_per_hour + ' per active hour.' : row.farm_verdict === 'WATCH' ? 'farming beats parking the capital in T-bills, but pays less than $' + EV.farm_threshold_usd_per_hour + ' per active hour — worth watching, not rushing.' : 'farming does not beat parking the capital in T-bills once gas and time are counted.') + ' One farmer is assumed to take ' + (EV.airdrop_pool_share * 100) + '% of implied value shared by about ' + EV.typical_farmers + ' farmers; change that assumption and the verdict moves with it.' })));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan — 7 steps' }),
      el('ol', { class: 'steps' }, steps.map(function (s) {
        var at = s.indexOf(' Cost: '); var action = at >= 0 ? s.slice(0, at) : s; var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
      }))));
    if (typeof dialog.showModal === 'function') { if (!dialog.open) dialog.showModal(); } else dialog.setAttribute('open', '');
  }
  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header()); shell.appendChild(lede()); shell.appendChild(controls());
    shell.appendChild(state.tab === 'pre-token' ? boardTable() : liveTable());
    if (state.tab === 'pre-token') shell.appendChild(modelPanel());
    app.appendChild(shell); app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }
  readHash(); render();
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dialog.open) dialog.close(); });
})();
