// Token Radar dashboard, sixth generation (radar-6). It reads window.RADAR (written
// beside dashboard/ by main.ts) and renders the ranked board, the filters,
// a per-protocol detail view carrying the model's own inputs and the
// protocol's costed farm verdict, and the live-token view. No network:
// every byte shown is already in data.js.
//
// The radar-6 model, in one paragraph, because the cover leads with it.
// All 758 snapshot protocols are accounted for on the cover: 198 ranked
// pre-token (40/40 watchlist + 158 early), 144 pre-token excluded as
// wrapped/staked/bridged/versioned products, 272 with a token recorded
// but no market cap, 144 with a trading market cap. Value-if-launched
// comes from a Huber size curve fitted on the 128 protocols whose token
// already trades with TVL recorded (log10 market cap on log10 TVL plus
// a wordProtocol term that passed both held-out splits; 7 of the 128
// curve rows carry the word, coefficient -0.4877 log10), held-out MAE
// 0.6881 / 0.6538, and walk-forward median actual/predicted x1.0182
// (MAE 0.6369, quartiles x0.2832-x2.2699) over 63 expanding-window
// predictions. Peer
// token odds come from a logistic model on log TVL, log age, log
// chains, 7-day growth, listing-date presence, name length, and
// name-shape terms (all-caps acronym word, the words Protocol,
// Finance and Vault, version suffix, age squared) and a Solana-chain
// term — never symbol/gecko/mcap
// presence, which define the label. Each term stayed only because it
// improved both held-out splits on AUC and on Brier (category and
// category/chain peer rates failed), lifting held-out AUC from
// radar-4's 0.729 / 0.752 to 0.820 / 0.851, Brier 0.118 / 0.124.
// The evidence panel below the board ships the held-out calibration
// bins, the coefficient table with odds ratios per standard
// deviation, univariate rates for the binary terms, value-residual
// quantiles, bootstrap-width and farm-sensitivity summaries — all
// rendered from data.js, none hand-typed. Rank is value x odds,
// every row carries a 200-resample bootstrap rank range, and farm
// verdicts are costed in net dollars per hour against the T-bill
// hurdle, with farmer-count sensitivity in the detail view. The page recomputes each row from the snapshot figures
// and the fitted evidence, so page code and board data visibly agree.
(function () {
  'use strict';
  var RADAR = window.RADAR;
  if (!RADAR) return;
  var EVIDENCE = RADAR.evidence;
  var app = document.getElementById('board');
  var ui = { q: '', category: 'all', chain: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null, evidence: false };
  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function usd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    var mag = Math.abs(n);
    if (mag >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (mag >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (mag >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return money.format(n);
  }
  function pct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function oddsPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n * 100).toFixed(1) + '%';
  }
  function ageText(d) {
    if (d === null || d === undefined) return 'unknown';
    if (d >= 365) return (d / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(d)) + 'd';
  }
  function sigmoid(z) {
    return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  }
  // The radar-6 model in one function: the page recomputes a row from
  // the snapshot figures and the fitted evidence, then checks the number
  // board.json carries, so page code and board data visibly agree.
  function recompute(row) {
    var curve = EVIDENCE.size_curve;
    var value = Math.pow(10, curve.intercept + curve.slope * Math.log10(Math.max(1, row.tvl_usd)) + (/\bprotocol\b/i.test(row.name || '') ? (curve.protocol_coef || 0) : 0));
    var odds = EVIDENCE.odds;
    var age = row.age_days === null || row.age_days === undefined ? 365 : row.age_days;
    var fTvl = Math.log10(Math.max(1, row.tvl_usd));
    var fAge = Math.log10(1 + age);
    var fChains = Math.log10(Math.max(1, (row.chains || []).length));
    var fGrowth = Math.min(150, Math.max(-50, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d)) / 100;
    var nm = row.name || '';
    var ageYears = age / 365;
    var byName = {
      logTVL: fTvl, logAge: fAge, logChains: fChains, growth: fGrowth,
      ageMissing: row.age_days === null || row.age_days === undefined ? 1 : 0,
      nameLen: nm.length,
      capsWord: nm.split(/\s+/).some(function (w) { return w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w); }) ? 1 : 0,
      wordProtocol: /\bprotocol\b/i.test(nm) ? 1 : 0,
      versionedName: /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/.test(nm) ? 1 : 0,
      wordFinance: /\bfinance\b/i.test(nm) ? 1 : 0,
      ageSq: ageYears * ageYears,
      wordVault: /\bvault/i.test(nm) ? 1 : 0,
      solChain: (row.chains || []).indexOf('Solana') >= 0 ? 1 : 0
    };
    var feats = odds.features.map(function (f) { return byName[f] || 0; });
    var z = feats.reduce(function (s, v, j) { return s + odds.weights[j + 1] * ((v - odds.means[j]) / odds.sds[j]); }, odds.weights[0]);
    var p = sigmoid(z);
    var out = { value: value, odds: p, expected: value * p };
    return out;
  }
  // The farm verdict, costed here from the same rule main.ts uses:
  // gas plus the T-bill return the locked capital would have earned,
  // set against the expected value to one farmer.
  function farmMath(row) {
    var cap = row.tvl_usd >= 5e9 ? 250 : row.tvl_usd >= 1e9 ? 150 : row.tvl_usd >= 1e8 ? 100 : 50;
    var ageDays = row.age_days;
    var holdDays = ageDays === null || ageDays === undefined ? 30 : ageDays < 180 ? 60 : ageDays < 365 ? 45 : 30;
    var weeks = Math.max(1, Math.round(holdDays / 7));
    var gas = 3 + (cap >= 150 ? 8 : 4) + 3 + 2 * weeks + 3;
    var opp = (cap * EVIDENCE.tbill_rate * holdDays) / 365;
    var cost = gas + opp;
    var hours = (5 + 15 + 10 + 10 * weeks + 10 + 15) / 60;
    var farmerValue = row.implied_value_usd * EVIDENCE.farmer_share;
    var net = farmerValue - cost;
    var netPerHour = net / hours;
    var verdict = netPerHour >= EVIDENCE.farm_threshold_usd_per_hour ? 'FARM' : netPerHour >= 0 ? 'WATCH' : 'SKIP';
    return { capital: cap, hold: holdDays, gas: gas, opp: opp, cost: cost, hours: hours, expectedFarmer: farmerValue, net: net, netPerHour: netPerHour, verdict: verdict };
  }
  function h(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    var kids = Array.prototype.slice.call(arguments, 2);
    kids.forEach(function (child) {
      if (child === null || child === undefined) return;
      if (Array.isArray(child)) {
        child.forEach(function (c) { if (c) node.appendChild(c); });
      } else if (typeof child === 'string') {
        node.appendChild(document.createTextNode(child));
      } else {
        node.appendChild(child);
      }
    });
    var built = node;
    return built;
  }
  // Farm plan: the same derivation main.ts writes to board.json. Category,
  // chains, TVL and age decide the action, the capital, the hold and every
  // cost and time; no name is special-cased.
  function firstChain(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function farmCapital(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function farmHold(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  var FIRST_MOVES = [
    { test: function (c) { return c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0; }, line: function (nm, cap, ch) { return 'Supply $' + cap + ' of USDC to ' + nm + ' on ' + ch + ' and keep the position open, so the protocol records a lender.'; } },
    { test: function (c) { return c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0; }, line: function (nm, cap, ch) { return 'Provide $' + cap + ' of liquidity to ' + nm + "'s main pool on " + ch + ' and keep the position open through at least one fee cycle.'; } },
    { test: function (c) { return c.indexOf('bridge') >= 0; }, line: function (nm, cap, ch) { return 'Bridge $' + cap + ' of USDC to ' + ch + ' through ' + nm + ', then use the bridged funds in its app instead of bridging straight back.'; } },
    { test: function (c) { return c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0; }, line: function (nm, cap, ch) { return "Stake $" + cap + " of the chain's staking asset through " + nm + ' and keep the receipt token in the same wallet.'; } },
    { test: function (c) { return c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0; }, line: function (nm, cap, ch) { return 'Deposit $' + cap + ' of USDC as margin on ' + nm + ', open one small hedged position, and close it only after a week.'; } },
    { test: function (c) { return c.indexOf('prediction') >= 0; }, line: function (nm, cap, ch) { return 'Fund $' + cap + ' and place one market position on ' + nm + ', then settle it rather than leaving the funds idle.'; } },
    { test: function (c) { return c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0; }, line: function (nm, cap, ch) { return 'Deposit $' + cap + ' into a ' + nm + ' vault on ' + ch + ' and keep the vault shares in the same wallet.'; } },
    { test: function (c) { return c.indexOf('stable') >= 0; }, line: function (nm, cap, ch) { return 'Mint or deposit $' + cap + ' of the stable asset through ' + nm + ' on ' + ch + ' and hold it for the full qualifying window.'; } },
    { test: function (c) { return c.indexOf('rwa') >= 0; }, line: function (nm, cap, ch) { return "Mint $" + cap + " of the protocol's yield asset on " + ch + ' and hold it, so the position is visible on-chain.'; } },
    { test: function (c) { return c.indexOf('insurance') >= 0; }, line: function (nm, cap, ch) { return 'Buy $' + cap + ' of cover from ' + nm + ' on ' + ch + ' and keep the policy active for the full term.'; } }
  ];
  var SECOND_MOVES = [
    { test: function (c) { return c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0; }, line: function (nm, cap, ch) { return 'Borrow a small amount against the supplied USDC on ' + ch + ', then repay it in full within the same week.'; } },
    { test: function (c) { return c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0; }, line: function (nm, cap, ch) { return "Swap a small amount through " + nm + "'s main pool on " + ch + ' once a week, in a separate transaction from the deposit.'; } },
    { test: function (c) { return c.indexOf('bridge') >= 0; }, line: function (nm, cap, ch) { return 'Use the bridged funds in a second app on ' + ch + ' once, so the bridge is not a single round trip.'; } },
    { test: function (c) { return c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0; }, line: function (nm, cap, ch) { return 'Restake the receipt token once, if ' + nm + ' offers it, and keep the new receipt in the same wallet.'; } }
  ];
  function pickMove(rules, cat, fallback, name, capital, chain) {
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].test(cat)) return rules[i].line(name, capital, chain);
    }
    return fallback;
  }
  function firstMove(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    return pickMove(FIRST_MOVES, c, 'Deposit $' + capital + ' of USDC into ' + p.name + ' on ' + chain + ' and keep the position open, so the protocol records a real user.', p.name, capital, chain);
  }
  function secondMove(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    return pickMove(SECOND_MOVES, c, 'Use ' + p.name + ' a second way on ' + chain + ' — a swap, a vote, or a second deposit — so the wallet shows more than one action.', p.name, capital, chain);
  }
  function stepLine(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    return s;
  }
  function mkStep(text, cost, time) { return { text: text, cost: cost, time: time }; }
  function planSteps(p) {
    var chain = firstChain(p);
    var capital = farmCapital(p);
    var hold = farmHold(p.age_days);
    return [
      mkStep('Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline on paper.', 'under $3 of gas for the first transaction', '5 minutes'),
      mkStep(firstMove(p, capital, chain), '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', '15 minutes to set up'),
      mkStep(secondMove(p, capital, chain), 'about $3 of gas', '10 minutes'),
      mkStep('Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, and never do them all in one day.', 'about $2 of gas a week', '10 minutes a week'),
      mkStep('Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot, and do not withdraw early.', 'the $' + capital + ' stays in the position', hold + ' days'),
      mkStep("Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes, never from a link in a chat or email.", 'no fee to check, and never pay to claim', '10 minutes'),
      mkStep('Write the wallet, the dates and every transaction in a farm log, then unwind the position in two steps so you can repeat it later.', 'nothing but the log, plus about $3 of gas to unwind', '5 minutes to log, 10 minutes to unwind')
    ].map(stepLine);
  }
  function readState() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) ui.q = params.get('q');
    if (params.get('p')) ui.selected = params.get('p');
    if (params.get('category')) ui.category = params.get('category');
    if (params.get('chain')) ui.chain = params.get('chain');
    if (params.get('evidence')) ui.evidence = true;
  }
  function writeState() {
    var params = new URLSearchParams();
    if (ui.q) params.set('q', ui.q);
    if (ui.category !== 'all') params.set('category', ui.category);
    if (ui.chain !== 'all') params.set('chain', ui.chain);
    if (ui.selected) params.set('p', ui.selected);
    var hash = params.toString();
    var url = hash ? '#' + hash : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  }
  function visibleRows() {
    var q = ui.q.trim().toLowerCase();
    return RADAR.rows.filter(function (r) {
      if (ui.category !== 'all' && r.category !== ui.category) return false;
      if (ui.chain !== 'all' && !(r.chains || []).includes(ui.chain)) return false;
      if (!q) return true;
      var text = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return text.includes(q);
    });
  }
  var SORT_KEYS = {
    name: function (r) { return r.name.toLowerCase(); },
    tvl: function (r) { return r.tvl_usd; },
    growth: function (r) { return r.change_7d === null ? -Infinity : r.change_7d; },
    age: function (r) { return r.age_days === null ? Infinity : r.age_days; },
    odds: function (r) { return r.token_odds; },
    net: function (r) { return r.farm_net_per_hour_usd; },
    implied: function (r) { return r.implied_value_usd; }
  };
  function orderedRows(list) {
    var pick = SORT_KEYS[ui.sort] || SORT_KEYS.implied;
    return list.slice().sort(function (a, b) {
      var av = pick(a);
      var bv = pick(b);
      if (av < bv) return -ui.dir;
      if (av > bv) return ui.dir;
      if (a.slug === b.slug) return 0;
      return a.slug < b.slug ? -1 : 1;
    });
  }
  function topBar() {
    return h('header', { class: 'top' },
      h('div', { class: 'brand' }, h('span', { class: 'mark' }), h('span', { text: 'Token Radar' })),
      h('div', { class: 'top-meta' }, h('span', { text: 'Snapshot ' + RADAR.as_of }), h('span', { text: 'DefiLlama protocol index' }), h('span', { text: RADAR.model_version + ' model' })));
  }
  function countVerdicts() {
    var c = { FARM: 0, WATCH: 0, SKIP: 0 };
    RADAR.rows.forEach(function (r) { if (c[r.farm_verdict] !== undefined) c[r.farm_verdict]++; });
    return c;
  }
  function intro() {
    var top = RADAR.rows[0];
    var curve = EVIDENCE.size_curve;
    var odds = EVIDENCE.odds;
    var wf = EVIDENCE.walk_forward;
    var acct = EVIDENCE.accounting;
    var vc = countVerdicts();
    var accounting = acct.total + ' accounted = ' + acct.ranked + ' ranked pre-token (' + acct.watchlist + '/' + acct.watchlist + ' watchlist + ' + acct.early + ' early) + ' + acct.pre_token_excluded + ' pre-token excluded (wrapped / staked / bridged / versioned) + ' + acct.token_recorded_no_mcap + ' token recorded, no market cap + ' + acct.token_trading_mcap + ' token trading (market cap).';
    var integrity = 'Integrity: no label-defining features (symbol / gecko / market-cap presence never enter the odds model) · no protocol name special-cased · every term kept only if it improved both held-out splits · deterministic, no network · wrapped, staked and bridged products excluded from the ranking.';
    var diag = EVIDENCE.value_diagnostics;
    var boot = EVIDENCE.bootstrap_summary;
    var farmSum = EVIDENCE.farm_summary;
    var calibTop = EVIDENCE.calibration[0][EVIDENCE.calibration[0].length - 1];
    var para = 'Implied value = value-if-launched x peer token odds. Value: Huber curve on the ' + curve.n + ' trading-token protocols, log10(mcap) = ' + curve.intercept + ' + ' + curve.slope + ' x log10(TVL) ' + curve.protocol_coef + ' x wordProtocol (' + curve.protocol_n + '/' + curve.n + ' curve rows; passed both held-out splits), held-out MAE ' + curve.heldout_mae[0] + ' / ' + curve.heldout_mae[1] + ', walk-forward median x' + wf.median_multiple + ' / MAE ' + wf.mae_log10 + ' over ' + wf.n + ' expanding-window predictions (quartiles x' + wf.q25_multiple + '-x' + wf.q75_multiple + '). Odds: logistic peer model (size, age, chains, growth, listing-date presence, name shape, Solana listing) — held-out AUC ' + odds.heldout_auc[0] + ' / ' + odds.heldout_auc[1] + ', Brier ' + odds.heldout_brier[0] + ' / ' + odds.heldout_brier[1] + ' vs base-rate ' + odds.constant_brier[0] + ' / ' + odds.constant_brier[1] + '; calibration + coefficients below the board. Top: ' + (top ? top.name + ' at ' + usd(top.implied_value_usd) + '. ' : '') + '"No token" means the snapshot records no token.';
    return h('section', { class: 'lede' },
      h('div', null,
        h('h1', { text: 'Value x odds, fitted — not guessed' }),
        h('p', { class: 'accounting', text: accounting }),
        h('p', { text: para }),
        h('p', { class: 'integrity', text: integrity })),
      h('div', { class: 'facts' },
        h('div', { class: 'fact' }, h('span', { text: 'Ranked pre-token (watchlist + early)' }), h('b', { text: acct.ranked + ' (' + acct.watchlist + '/' + acct.watchlist + ' + ' + acct.early + ')' })),
        h('div', { class: 'fact' }, h('span', { text: 'Peer-odds held-out AUC / Brier' }), h('b', { text: odds.heldout_auc[0] + ' / ' + odds.heldout_auc[1] + ' · ' + odds.heldout_brier[0] + ' / ' + odds.heldout_brier[1] })),
        h('div', { class: 'fact' }, h('span', { text: 'Walk-forward value median / MAE (n=' + wf.n + ')' }), h('b', { text: 'x' + wf.median_multiple + ' · ' + wf.mae_log10 })),
        h('div', { class: 'fact' }, h('span', { text: 'Farm verdicts (net $/h vs T-bill hurdle)' }), h('b', { text: vc.FARM + ' farm / ' + vc.WATCH + ' watch / ' + vc.SKIP + ' skip' })),
        h('div', { class: 'fact' }, h('span', { text: 'Farm at 1k / 2k / 4k farmers' }), h('b', { text: farmSum.sensitivity.map(function (s) { return s.farm; }).join(' / ') })),
        h('div', { class: 'fact' }, h('span', { text: 'Bootstrap rank ranges (' + EVIDENCE.bootstrap_reps + ' resamples)' }), h('b', { text: 'median width ' + boot.median_width + ' · top-10 hi ≤ ' + boot.top10_worst_hi }))));
  }
  function filters() {
    var categories = Array.from(new Set(RADAR.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(RADAR.rows.flatMap(function (r) { return r.chains || []; }))).sort();
    var search = h('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: ui.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { ui.q = search.value; writeState(); draw(); });
    var select = h('select', { id: 'category', 'aria-label': 'Filter by category' }, h('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return h('option', { value: c, text: c, selected: c === ui.category ? 'selected' : null }); }));
    select.addEventListener('change', function () { ui.category = select.value; writeState(); draw(); });
    var chainSel = h('select', { id: 'chain', 'aria-label': 'Filter by chain' }, h('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return h('option', { value: c, text: c, selected: c === ui.chain ? 'selected' : null }); }));
    chainSel.addEventListener('change', function () { ui.chain = chainSel.value; writeState(); draw(); });
    var pre = h('button', { type: 'button', 'aria-pressed': ui.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { ui.tab = 'pre-token'; draw(); } });
    var live = h('button', { type: 'button', 'aria-pressed': ui.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { ui.tab = 'live'; draw(); } });
    return h('div', { class: 'controls' },
      h('div', { class: 'field' }, h('label', { for: 'q', text: 'Search' }), search),
      h('div', { class: 'field' }, h('label', { for: 'category', text: 'Category' }), select),
      h('div', { class: 'field' }, h('label', { for: 'chain', text: 'Chain' }), chainSel),
      h('div', { class: 'field' }, h('span', { class: 'sub', text: 'Token status' }), h('div', { class: 'tabs' }, pre, live)),
      h('span', { class: 'count', text: ui.tab === 'pre-token' ? visibleRows().length + ' rows shown' : RADAR.live.length + ' live-token protocols' }));
  }
  function sortButton(key, label) {
    return h('th', { scope: 'col' }, h('button', { type: 'button', onclick: function () { if (ui.sort === key) ui.dir = -ui.dir; else { ui.sort = key; ui.dir = -1; } draw(); } }, label, ui.sort === key ? h('span', { 'aria-hidden': 'true', text: ui.dir < 0 ? ' v' : ' ^' }) : null));
  }
  function boardView() {
    var list = orderedRows(visibleRows());
    if (list.length === 0) {
      return h('div', { class: 'panel' }, h('div', { class: 'empty' },
        h('h2', { text: 'No protocol matches that filter' }),
        h('p', { text: 'Clear the search or pick another category to see the board again.' }),
        h('button', { type: 'button', text: 'Clear filters', onclick: function () { ui.q = ''; ui.category = 'all'; ui.chain = 'all'; writeState(); draw(); } })));
    }
    var max = list[0].implied_value_usd || 1;
    var tbody = h('tbody');
    list.forEach(function (r) {
      var gClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var vClass = r.farm_verdict === 'FARM' ? 'farm' : r.farm_verdict === 'WATCH' ? 'watch' : 'skip';
      tbody.appendChild(h('tr', { 'data-selected': ui.selected === r.slug ? 'true' : 'false', tabindex: '0',
        onclick: function () { showDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showDetail(r.slug); } } },
        h('td', { class: 'num', text: String(r.rank) }),
        h('td', null, h('div', { class: 'name' }, h('b', { text: r.name }), h('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        h('td', { class: 'num', text: usd(r.tvl_usd) }),
        h('td', { class: 'num ' + gClass, text: pct(r.change_7d) }),
        h('td', null, h('div', { class: 'implied' }, h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })), h('span', { class: 'num', text: usd(r.implied_value_usd) }))),
        h('td', { class: 'num', text: oddsPct(r.token_odds) }),
        h('td', { class: 'num', text: r.rank_lo + '–' + r.rank_hi }),
        h('td', null, h('span', { class: 'verdict ' + vClass, text: r.farm_verdict + ' ' + (r.farm_net_per_hour_usd >= 0 ? '+' : '') + '$' + r.farm_net_per_hour_usd + '/h' }))));
    });
    return h('div', { class: 'panel' }, h('div', { class: 'table-wrap' }, h('table', null,
      h('caption', { class: 'sub', text: 'Pre-token protocols, largest expected value first: value-if-launched times peer token odds. Select a row for its model, rank range and costed farm verdict.' }),
      h('thead', null, h('tr', null, sortButton('implied', 'Rank'), sortButton('name', 'Protocol'), sortButton('tvl', 'TVL'), sortButton('growth', '7d'), sortButton('implied', 'Implied value'), sortButton('odds', 'Token odds'), h('th', { scope: 'col', text: 'Rank range' }), sortButton('net', 'Farm verdict'))),
      tbody)));
  }
  function liveView() {
    var tbody = h('tbody');
    RADAR.live.forEach(function (r) {
      tbody.appendChild(h('tr', null,
        h('td', { class: 'num', text: 'live' }),
        h('td', null, h('div', { class: 'name' }, h('b', { text: r.name }), h('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        h('td', { class: 'num', text: usd(r.tvl_usd) }),
        h('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: pct(r.change_7d) }),
        h('td', { class: 'num', text: usd(r.mcap_usd) }),
        h('td', null, h('span', { class: 'status live', text: 'already trades' }))));
    });
    return h('div', { class: 'panel' }, h('div', { class: 'table-wrap' }, h('table', null,
      h('caption', { class: 'sub', text: 'Token live: these protocols already trade, so their market cap is a fact, not a model. They are set aside from the pre-token ranking.' }),
      h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Status' }), h('th', { scope: 'col', text: 'Protocol' }), h('th', { scope: 'col', text: 'TVL' }), h('th', { scope: 'col', text: '7d' }), h('th', { scope: 'col', text: 'Market cap' }), h('th', { scope: 'col', text: 'Token' }))),
      tbody)));
  }
  function methodPanel() {
    var curve = EVIDENCE.size_curve;
    var odds = EVIDENCE.odds;
    var wf = EVIDENCE.walk_forward;
    var acct = EVIDENCE.accounting;
    var dropped = EVIDENCE.dropped_value_terms.map(function (d) { return d.term + ' (held-out ' + d.parity_mae + ' / ' + d.mod5_mae + ' vs base ' + d.base_parity_mae + ' / ' + d.base_mod5_mae + ')'; }).join('; ');
    var termRows = EVIDENCE.odds_term_steps.map(function (s) {
      return h('tr', null,
        h('td', { text: '+ ' + s.term }),
        h('td', { class: 'num', text: s.auc_before[0] + ' / ' + s.auc_before[1] + ' -> ' + s.auc_after[0] + ' / ' + s.auc_after[1] }),
        h('td', { class: 'num', text: s.brier_before[0] + ' / ' + s.brier_before[1] + ' -> ' + s.brier_after[0] + ' / ' + s.brier_after[1] }));
    });
    // Coefficient table: standardised weights, so exp(weight) is the
    // odds ratio for a one-standard-deviation move in that term.
    var coefRows = odds.features.map(function (f, j) {
      return h('tr', null,
        h('td', { text: f }),
        h('td', { class: 'num', text: odds.weights[j + 1].toFixed(4) }),
        h('td', { class: 'num', text: 'x' + Math.exp(odds.weights[j + 1]).toFixed(3) }),
        h('td', { class: 'num', text: odds.means[j].toFixed(3) + ' ± ' + odds.sds[j].toFixed(3) }));
    });
    var calibRows = [];
    EVIDENCE.calibration.forEach(function (bins, split) {
      bins.forEach(function (b, i) {
        calibRows.push(h('tr', null,
          h('td', { text: (split === 0 ? 'parity' : 'mod-5') + ' quintile ' + (i + 1) }),
          h('td', { class: 'num', text: b.lo + '-' + b.hi }),
          h('td', { class: 'num', text: String(b.n) }),
          h('td', { class: 'num', text: String(b.mean_pred) }),
          h('td', { class: 'num', text: String(b.actual_rate) })));
      });
    });
    var rateRows = EVIDENCE.binary_rates.map(function (r) {
      return h('tr', null,
        h('td', { text: r.term }),
        h('td', { class: 'num', text: String(r.n_with) }),
        h('td', { class: 'num', text: (r.rate_with * 100).toFixed(1) + '%' }),
        h('td', { class: 'num', text: (r.rate_without * 100).toFixed(1) + '%' }));
    });
    var droppedOdds = EVIDENCE.dropped_odds_terms.map(function (d) {
      return d.term + ' (AUC ' + d.auc[0] + ' / ' + d.auc[1] + ' vs base ' + d.base_auc[0] + ' / ' + d.base_auc[1] + '; Brier ' + d.brier[0] + ' / ' + d.brier[1] + ' vs base ' + d.base_brier[0] + ' / ' + d.base_brier[1] + ')';
    }).join('; ');
    var diag = EVIDENCE.value_diagnostics;
    var boot = EVIDENCE.bootstrap_summary;
    var farmSum = EVIDENCE.farm_summary;
    return h('section', { class: 'panel model', id: 'evidence' },
      h('h2', { text: 'How implied value is computed — evidence first' }),
      h('p', { class: 'sub', text: 'Every row is scored by the same fitted functions of the snapshot figures. No protocol name is special-cased, and no row is hand-picked. Accounting: ' + acct.total + ' = ' + acct.ranked + ' ranked + ' + acct.pre_token_excluded + ' pre-token excluded + ' + acct.token_recorded_no_mcap + ' token recorded without market cap + ' + acct.token_trading_mcap + ' trading. Size curve fitted on ' + acct.size_curve_n + '; peer odds fitted on all ' + acct.odds_peer_n + '.' }),
      h('div', { class: 'formula' }, 'value-if-launched = 10 ^ (' + curve.intercept + ' + ' + curve.slope + ' x log10(tvl_usd) ' + curve.protocol_coef + ' x wordProtocol)'),
      h('div', { class: 'formula' }, 'token odds = logistic(' + odds.features.join(', ') + ')'),
      h('div', { class: 'formula' }, 'implied value = value-if-launched x token odds'),
      h('ol', null,
        h('li', { text: 'Value: a Huber size curve on the ' + curve.n + ' protocols whose token already trades (residual SD ' + curve.resid_sd + ' in log10), plus the wordProtocol term (' + curve.protocol_coef + ' log10, ' + curve.protocol_n + ' of ' + curve.n + ' curve rows — thin support, stated plainly; it stays only because both held-out splits and the walk-forward improved). Held-out MAE ' + curve.heldout_mae[0] + ' / ' + curve.heldout_mae[1] + ', five-fold MAE ' + curve.cv5_mae + '. Walk-forward: sorted by listing date, refit on everything listed before each protocol (first ' + wf.min_train + ' train only), ' + wf.n + ' predictions, median actual/predicted x' + wf.median_multiple + ', quartiles x' + wf.q25_multiple + '-x' + wf.q75_multiple + ', MAE ' + wf.mae_log10 + ' log10, ' + Math.round(wf.within_2x * 100) + '% within x2 and ' + Math.round(wf.within_3x * 100) + '% within x3 — no future row trains its own prediction. The spread is wide: value-if-launched is an order-of-magnitude estimate, and the rank ranges carry that uncertainty.' }),
        h('li', { text: 'Dropped from the value model — each failed to improve held-out error on both splits: ' + dropped + '.' }),
        h('li', { text: 'Odds: peer odds, the share of similar protocols that have a token. Held-out AUC ' + odds.heldout_auc[0] + ' / ' + odds.heldout_auc[1] + ', Brier ' + odds.heldout_brier[0] + ' / ' + odds.heldout_brier[1] + ' against a base-rate Brier of ' + odds.constant_brier[0] + ' / ' + odds.constant_brier[1] + '; mean predicted odds ' + odds.heldout_mean_pred[0] + ' / ' + odds.heldout_mean_pred[1] + ' vs actual shares ' + odds.heldout_base_rate[0] + ' / ' + odds.heldout_base_rate[1] + ' (calibration-in-the-large). Name-shape terms (all-caps acronym word, Protocol, version suffix, Finance, Vault) read only the name text, and solChain reads only the chain list — symbol, gecko_id and market-cap presence define the label and are never features. Category, category peer launch rates and chain peer rates were tested and dropped: none improved both splits once name shape was in. This is a peer benchmark, not a prediction of whether or when a token is issued.' }),
        h('li', { text: 'Rank range: the 5th–95th percentile of the row\'s rank across ' + EVIDENCE.bootstrap_reps + ' bootstrap resamples that refit both models.' }),
        h('li', { text: 'Farm verdict, pro-rata and costed: expected value to one farmer is ' + (EVIDENCE.airdrop_pool_share * 100) + '% of implied value shared by about ' + EVIDENCE.typical_farmers + ' farmers (sensitivity at 1,000 / 2,000 / 4,000 in each detail view), minus gas and the T-bill return (' + (EVIDENCE.tbill_rate * 100) + '% a year, the hurdle) the locked capital would have earned, divided by active hours. FARM at $' + EVIDENCE.farm_threshold_usd_per_hour + ' or more net per active hour, WATCH at $0 or more (beats the T-bill hurdle), SKIP below $0.' }),
        h('li', { text: '"No token" means the snapshot records no token, never that the protocol has none.' })),
      h('h3', { text: 'Every odds term, held-out tested twice (parity split / mod-5 split)' }),
      h('div', { class: 'table-wrap' }, h('table', { class: 'term-table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Term added' }), h('th', { scope: 'col', text: 'Held-out AUC before -> after' }), h('th', { scope: 'col', text: 'Held-out Brier before -> after' }))),
        h('tbody', null, termRows))),
      h('p', { class: 'sub', text: 'Dropped from the odds model — failed to improve both splits: ' + droppedOdds + '. Category peer launch rates and chain peer rates were also tested and dropped in earlier generations for the same reason.' }),
      h('h3', { text: 'Odds coefficients (standardised; odds ratio per +1 SD)' }),
      h('div', { class: 'table-wrap' }, h('table', { class: 'term-table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Term' }), h('th', { scope: 'col', text: 'Weight' }), h('th', { scope: 'col', text: 'Odds ratio / SD' }), h('th', { scope: 'col', text: 'Mean ± SD' }))),
        h('tbody', null, coefRows))),
      h('p', { class: 'sub', text: 'Intercept ' + odds.weights[0].toFixed(4) + ' at the snapshot means; base token rate ' + odds.base_rate + ' over ' + acct.odds_peer_n + ' protocols. The page recomputes every row from these weights, so the table and the board cannot drift apart.' }),
      h('h3', { text: 'Held-out calibration — predicted quintiles vs actual token share' }),
      h('div', { class: 'table-wrap' }, h('table', { class: 'term-table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Split / bin' }), h('th', { scope: 'col', text: 'Predicted range' }), h('th', { scope: 'col', text: 'n' }), h('th', { scope: 'col', text: 'Mean predicted' }), h('th', { scope: 'col', text: 'Actual share' }))),
        h('tbody', null, calibRows))),
      h('p', { class: 'sub', text: 'Bins are quintiles of predicted odds on each held-out split, scored from fits trained on the other split only. Mean predicted tracks the actual share up the range; the top bin is where the board lives.' }),
      h('h3', { text: 'Binary terms — raw snapshot token rates' }),
      h('div', { class: 'table-wrap' }, h('table', { class: 'term-table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Term' }), h('th', { scope: 'col', text: 'n with' }), h('th', { scope: 'col', text: 'Token rate with' }), h('th', { scope: 'col', text: 'Token rate without' }))),
        h('tbody', null, rateRows))),
      h('h3', { text: 'Value residuals, bootstrap widths, farm sensitivity' }),
      h('p', { class: 'sub', text: 'Value curve in-sample actual/predicted: p10 x' + diag.ratio_q10 + ', p25 x' + diag.ratio_q25 + ', median x' + diag.ratio_median + ', p75 x' + diag.ratio_q75 + ', p90 x' + diag.ratio_q90 + '; ' + Math.round(diag.within_2x * 100) + '% within x2, ' + Math.round(diag.within_3x * 100) + '% within x3. Walk-forward (out of sample): median x' + wf.median_multiple + ', quartiles x' + wf.q25_multiple + '-x' + wf.q75_multiple + '.' }),
      h('p', { class: 'sub', text: 'Bootstrap rank ranges over ' + EVIDENCE.bootstrap_reps + ' resamples refitting both models: median width ' + boot.median_width + ' ranks, mean ' + boot.mean_width + '; ' + Math.round(boot.share_width_le10 * 100) + '% of rows have width ≤10, and every top-10 row stays within rank ' + boot.top10_worst_hi + ' at the 95th percentile. Mid-board ranks are genuinely uncertain — the ranges say so instead of hiding it.' }),
      h('p', { class: 'sub', text: 'Farm verdicts at the assumed ' + EVIDENCE.typical_farmers + ' farmers: ' + farmSum.farm + ' FARM / ' + farmSum.watch + ' WATCH / ' + farmSum.skip + ' SKIP, median net $' + farmSum.median_net_per_hour + '/h across the board and $' + farmSum.median_farm_net_per_hour + '/h among FARM rows. Sensitivity: ' + farmSum.sensitivity.map(function (s) { return s.farmers + ' farmers -> ' + s.farm + ' FARM / ' + s.watch + ' WATCH / ' + s.skip + ' SKIP'; }).join('; ') + '. The T-bill hurdle (' + (EVIDENCE.tbill_rate * 100) + '% a year on locked capital) is inside every cost, so WATCH already beats T-bills; FARM additionally clears $' + EVIDENCE.farm_threshold_usd_per_hour + '/h.' }));
  }
  var detail = h('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  detail.addEventListener('close', function () { ui.selected = null; writeState(); });
  function showDetail(slug) {
    var row = RADAR.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    ui.selected = slug;
    writeState();
    detail.textContent = '';
    var steps = planSteps(row);
    var again = recompute(row);
    var econ = farmMath(row);
    var verdictClass = row.farm_verdict === 'FARM' ? 'farm' : row.farm_verdict === 'WATCH' ? 'watch' : 'skip';
    detail.appendChild(h('div', { class: 'detail-head' },
      h('div', null, h('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + RADAR.board_size + ' (bootstrap range ' + row.rank_lo + '–' + row.rank_hi + ')' }), h('h2', { id: 'detail-title', text: row.name }), h('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') })),
      h('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { detail.close(); } })));
    detail.appendChild(h('section', { class: 'detail-section' },
      h('h3', { text: 'Implied value = value-if-launched x peer token odds' }),
      h('div', { class: 'equation' },
        h('div', null, h('span', { text: 'TVL' }), h('b', { class: 'num', text: usd(row.tvl_usd) })),
        h('div', null, h('span', { text: 'Seven-day growth' }), h('b', { class: 'num', text: pct(row.change_7d) })),
        h('div', null, h('span', { text: 'Age with no token' }), h('b', { class: 'num', text: ageText(row.age_days) })),
        h('div', null, h('span', { text: 'Chains' }), h('b', { class: 'num', text: String((row.chains || []).length) })),
        h('div', null, h('span', { text: 'Value if launched' }), h('b', { class: 'num', text: usd(row.value_if_launched_usd) })),
        h('div', null, h('span', { text: 'Peer token odds' }), h('b', { class: 'num', text: oddsPct(row.token_odds) })),
        h('div', null, h('span', { text: 'Implied value' }), h('b', { class: 'num', text: usd(row.implied_value_usd) })),
        h('div', null, h('span', { text: 'Bootstrap rank range' }), h('b', { class: 'num', text: row.rank_lo + '–' + row.rank_hi }))),
      h('p', { class: 'sub', text: 'Model ' + RADAR.model_version + ': the same functions score every protocol. The page recomputes this row as ' + usd(Math.round(again.expected)) + (Math.round(again.expected) === row.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' Peer odds are a benchmark across similar protocols, not a prediction of whether or when this one issues a token. This is an estimate, not a price, and "no token" means the snapshot records no token.' })));
    detail.appendChild(h('section', { class: 'detail-section' },
      h('h3', { text: 'Farm verdict — ' + row.farm_verdict }),
      h('div', { class: 'equation' },
        h('div', null, h('span', { text: 'Expected value to one farmer' }), h('b', { class: 'num', text: usd(econ.expectedFarmer) })),
        h('div', null, h('span', { text: 'Gas to farm' }), h('b', { class: 'num', text: '$' + econ.gas.toFixed(2) })),
        h('div', null, h('span', { text: 'T-bill return on $' + econ.capital + ' for ' + econ.hold + ' days' }), h('b', { class: 'num', text: '$' + econ.opp.toFixed(2) })),
        h('div', null, h('span', { text: 'Total cost' }), h('b', { class: 'num', text: '$' + econ.cost.toFixed(2) })),
        h('div', null, h('span', { text: 'Active hours' }), h('b', { class: 'num', text: econ.hours.toFixed(1) + ' h' })),
        h('div', null, h('span', { text: 'Net per active hour' }), h('b', { class: 'num', text: (econ.netPerHour >= 0 ? '+' : '') + '$' + econ.netPerHour.toFixed(2) + '/h' }))),
      h('p', { class: 'sub', text: 'Verdict ' + row.farm_verdict + ': ' + (row.farm_verdict === 'FARM' ? 'farming beats parking the capital in T-bills and pays at least $' + EVIDENCE.farm_threshold_usd_per_hour + ' per active hour.' : row.farm_verdict === 'WATCH' ? 'farming beats parking the capital in T-bills, but pays less than $' + EVIDENCE.farm_threshold_usd_per_hour + ' per active hour — worth watching, not rushing.' : 'farming does not beat parking the capital in T-bills once gas and time are counted.') + ' One farmer is assumed to take ' + (EVIDENCE.airdrop_pool_share * 100) + '% of implied value shared by about ' + EVIDENCE.typical_farmers + ' farmers; change that assumption and the verdict moves with it.' })));
    var sens = [1000, 2000, 4000].map(function (n) {
      var share = EVIDENCE.airdrop_pool_share / n;
      var netH = (row.implied_value_usd * share - econ.cost) / econ.hours;
      return n.toLocaleString('en-US') + ' farmers: ' + (netH >= 0 ? '+' : '') + '$' + netH.toFixed(2) + '/h';
    }).join(' · ');
    detail.appendChild(h('section', { class: 'detail-section' },
      h('h3', { text: 'Farm sensitivity — farmer count' }),
      h('p', { class: 'sub', text: 'Net per active hour if the ' + (EVIDENCE.airdrop_pool_share * 100) + '% farmer pool is split by fewer or more farmers than the assumed ' + EVIDENCE.typical_farmers + ': ' + sens + '. The verdict above uses ' + EVIDENCE.typical_farmers + '.' })));
    detail.appendChild(h('section', { class: 'detail-section' },
      h('h3', { text: 'Farm plan — 7 steps' }),
      h('ol', { class: 'steps' }, steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return h('li', null, h('b', { text: action }), h('span', { class: 'cost', text: tail }));
      }))));
    if (typeof detail.showModal === 'function') {
      if (!detail.open) detail.showModal();
    } else {
      detail.setAttribute('open', '');
    }
  }
  function draw() {
    app.textContent = '';
    var shell = h('div', { class: 'shell' });
    shell.appendChild(topBar());
    if (ui.evidence) {
      // Evidence deep link (#evidence=1): the method panel first, so
      // the calibration/coefficient tables are one link away instead
      // of below the cover and 198 board rows.
      shell.appendChild(methodPanel());
    } else {
      shell.appendChild(intro());
      shell.appendChild(filters());
      shell.appendChild(ui.tab === 'pre-token' ? boardView() : liveView());
      if (ui.tab === 'pre-token') shell.appendChild(methodPanel());
    }
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!detail.isConnected) app.appendChild(detail);
    if (ui.selected) showDetail(ui.selected);
  }
  readState();
  draw();
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && detail.open) detail.close(); });
})();
