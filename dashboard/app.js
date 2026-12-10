// Token Radar's dashboard (model radar-2). It reads window.RADAR — written beside dashboard/ by
// main.ts from the same board that board.json carries — and renders the ranked board, its filters,
// a per-protocol detail drawer with the model's own arithmetic and the protocol's farm plan, the
// live-token set the multiples were calibrated from, and the methodology. The farm plan and every
// figure on the page are the board's own: this file computes nothing the board does not carry, so
// the screenshots and the code cannot disagree with the data. No network: every byte is in data.js.
// The header and controls are built once; filtering only re-renders the results region, so the
// search box never loses focus while typing.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', min: 0, wl: false, tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return 'x' + Number(n).toFixed(n >= 1 ? 2 : 3); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('min')) state.min = Number(params.get('min')) || 0;
    if (params.get('wl') === '1') state.wl = true;
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.min) params.set('min', String(state.min));
    if (state.wl) params.set('wl', '1');
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.min && r.implied_value_usd < state.min) return false;
      if (state.wl && !r.watchlist) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category || '', (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? -1 : a.age_days; bv = b.age_days === null ? -1 : b.age_days; }
      else if (key === 'launch') { av = a.model.launch_score; bv = b.model.launch_score; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.rank - b.rank;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' },
        el('span', { class: 'mark' }),
        el('div', null,
          el('div', { class: 'brand-name', text: 'Token Radar' }),
          el('div', { class: 'brand-sub', text: 'pre-token protocols, ranked by implied value' })
        )
      ),
      el('div', { class: 'top-meta' },
        el('span', null, 'snapshot ', el('b', { text: DATA.as_of })),
        el('span', null, 'source ', el('b', { text: 'DefiLlama protocol index' })),
        el('span', null, 'model ', el('b', { text: DATA.model_version }))
      )
    );
  }

  function lede() {
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: 'Which pre-token protocol is worth farming next?' }),
        el('p', null,
          'Every protocol in the snapshot that records no token, ranked by the value its token would plausibly carry at launch. The ',
          el('b', { text: DATA.watchlist_size + ' watchlist protocols' }),
          ' (at least $' + Math.round(DATA.floor_usd / 1e6) + 'M of TVL, no token on record) are the floor, never the ceiling: the radar also scores ',
          el('b', { text: DATA.early_size + ' early protocols' }),
          ' below that floor. Wrapped and staked products of tokens that already trade are screened out by name and category. Implied value is this model’s claim, not a price and not a promise.'
        )
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token protocols ranked' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Early rows below the floor' }), el('b', { text: String(DATA.early_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Live-token protocols set aside' }), el('b', { text: String(DATA.live_size) }))
      )
    );
  }

  var MIN_OPTIONS = [
    [0, 'Any value'], [1e6, '$1M and up'], [1e7, '$10M and up'], [5e7, '$50M and up'], [1e8, '$100M and up'], [5e8, '$500M and up']
  ];
  var countSpan = el('span', { class: 'count', text: '' });

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); renderResults(); });
    var select = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    select.addEventListener('change', function () { state.category = select.value; writeHash(); renderResults(); });
    var minSel = el('select', { id: 'min', 'aria-label': 'Filter by implied value' },
      MIN_OPTIONS.map(function (o) { return el('option', { value: String(o[0]), text: o[1], selected: state.min === o[0] ? 'selected' : null }); })
    );
    minSel.addEventListener('change', function () { state.min = Number(minSel.value) || 0; writeHash(); renderResults(); });
    var wlBox = el('input', { type: 'checkbox', id: 'wl', checked: state.wl ? 'checked' : null });
    wlBox.addEventListener('change', function () { state.wl = wlBox.checked; writeHash(); renderResults(); });
    var pre = el('button', { type: 'button', id: 'tab-pre', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; syncTabs(); renderResults(); } });
    var live = el('button', { type: 'button', id: 'tab-live', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { state.tab = 'live'; syncTabs(); renderResults(); } });
    function syncTabs() {
      pre.setAttribute('aria-pressed', state.tab === 'pre-token' ? 'true' : 'false');
      live.setAttribute('aria-pressed', state.tab === 'live' ? 'true' : 'false');
    }
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), select),
      el('div', { class: 'field' }, el('label', { for: 'min', text: 'Implied value' }), minSel),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Scope' }), el('label', { class: 'check' }, wlBox, 'Watchlist only')),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Token status' }), el('div', { class: 'tabs' }, pre, live)),
      countSpan
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } renderResults(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or widen the filters to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.min = 0; state.wl = false; writeHash(); renderAll(); } })
      ));
    }
    var max = Math.max.apply(null, list.map(function (r) { return r.implied_value_usd; })) || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'rank', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('div', null, el('b', { text: r.name }), r.watchlist ? el('span', { class: 'wl', text: 'WATCHLIST' }) : null),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' · ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') : 'an unnamed chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', null, el('div', { class: 'score' },
          el('span', { class: 'bar amber', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, r.model.launch_score) + '%' })),
          el('span', { class: 'num', text: String(r.model.launch_score) })
        )),
        el('td', null, el('div', { class: 'implied' },
          el('span', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        ))
      );
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols by implied value. Launch score (0-100) is the protocol’s standing in this field on TVL, tenure, momentum and breadth; it orders nothing. Select a row for its model and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('launch', 'Launch'),
            sortHeader('implied', 'Implied value')
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' · ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.mcap_tvl === null ? 'n/a' : r.mcap_tvl.toFixed(2) + 'x' }),
        el('td', null, el('span', { class: 'status live', text: 'already trades' }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Already trading: these protocols are set aside from the ranking, and their market-cap / TVL ratios are the comparables the model’s category multiples are calibrated from.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'Cap / TVL' }), el('th', { scope: 'col', text: 'Token' }))),
          tbody
        )
      )
    );
  }

  function modelPanel() {
    var m = DATA.model;
    var c = DATA.calibration;
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', null, 'One function scores every protocol from the snapshot’s own figures. No name is special-cased and no row is hand-picked; open any row and the page shows the same arithmetic the board carries.'),
      el('div', { class: 'formula', text: 'implied = tvl x category_multiple x growth_factor x tenure_factor x breadth_factor' }),
      el('div', { class: 'factors' },
        el('div', { class: 'factor' }, el('h3', { text: '1 · CATEGORY MULTIPLE' }),
          el('p', null, 'What the market pays for $1 of TVL in this category: the median market-cap / TVL of its live-token peers in this snapshot, winsorised to [' + m.peer_ratio_floor + ', ' + m.peer_ratio_cap + '], shrunk toward the global median by peer count (weight ' + m.peer_shrinkage + '), clamped to [' + m.multiple_floor + ', ' + m.multiple_cap + ']. A category with no live peer uses the global median, ' + c.global_median_multiple.toFixed(3) + 'x, calibrated from ' + c.live_peer_count + ' live protocols across ' + c.categories_with_peers + ' categories.')),
        el('div', { class: 'factor' }, el('h3', { text: '2 · GROWTH FACTOR' }),
          el('p', null, 'Seven-day TVL momentum, damped so one wild week cannot mint a valuation: g = clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + '), factor = 1 + ' + m.growth_weight + ' x (g/100) / (1 + |g|/100). +10% gives x1.03, +100% gives x1.15, -50% gives x0.90. Unreported growth counts as 0.')),
        el('div', { class: 'factor' }, el('h3', { text: '3 · TENURE FACTOR' }),
          el('p', null, 'How long the protocol has run with no token, from its first listing to the snapshot date: ' + m.tenure_floor + ' + ' + m.tenure_range + ' x ln(1 + age) / ln(1 + ' + m.tenure_days + '), so x0.80 at launch and x1.20 at five years. The median protocol here has run ' + c.median_age_days + ' days. An unrecorded age uses that median, never a silent zero.')),
        el('div', { class: 'factor' }, el('h3', { text: '4 · BREADTH FACTOR' }),
          el('p', null, 'Distribution: 1 + ' + m.breadth_per_chain + ' for each chain beyond the first, up to ' + m.breadth_max_extra + ' extra chains (x' + (1 + m.breadth_per_chain * m.breadth_max_extra).toFixed(2) + '). Six live chains are six user bases to convert at launch; one chain is one.'))
      ),
      el('p', null, 'The ', el('b', { text: 'launch score' }), ' (0-100) is separate: each protocol’s percentile in this pre-token field on TVL (40%), tenure (25%), momentum (20%) and breadth (15%). It orders nothing — rank is implied value alone — but it shows at a glance which rows are heavy, seasoned and moving.')
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); renderResults(); });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    var m = row.model;
    dialog.textContent = '';
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'kicker', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + (row.watchlist ? ' · watchlist' : ' · early radar') }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' · ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied value, step by step' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL (snapshot)' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Category multiple (' + (row.category || 'uncategorised') + ', ' + (m.category_peers ? m.category_peers + ' live peers' : 'no live peers: global median') + ')' }), el('b', { class: 'num', text: fmtMult(m.category_multiple) })),
        el('div', null, el('span', { text: 'Growth factor (7d ' + fmtPct(row.change_7d) + ')' }), el('b', { class: 'num', text: fmtMult(m.growth_factor) })),
        el('div', null, el('span', { text: 'Tenure factor (' + fmtAge(row.age_days) + ' with no token)' }), el('b', { class: 'num', text: fmtMult(m.tenure_factor) })),
        el('div', null, el('span', { text: 'Breadth factor (' + m.chains_count + (m.chains_count === 1 ? ' chain' : ' chains') + ')' }), el('b', { class: 'num', text: fmtMult(m.breadth_factor) })),
        el('div', { class: 'total' }, el('span', { text: 'Implied value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { class: 'note', text: 'First listed ' + (row.listed_at || 'on an unrecorded date') + '; records no token in this snapshot (that is DefiLlama’s record, not proof none exists). Launch score ' + m.launch_score + ' of 100 against the rest of this field. Factors are shown to four decimals, so the product may differ from the board’s figure by a rounding hair. An estimate, not a price.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan' }),
      el('ol', { class: 'steps' }, row.farm_steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
      })),
      el('p', { class: 'note', text: 'The plan is generated from this protocol’s category, primary chain, TVL tier and age — the same text board.json carries for this row.' })
    ));
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  var results = el('div', { id: 'results' });

  function renderResults() {
    results.textContent = '';
    countSpan.textContent = state.tab === 'pre-token'
      ? rows().length + ' of ' + DATA.board_size + ' rows shown'
      : DATA.live.length + ' live-token protocols';
    if (state.tab === 'pre-token') {
      results.appendChild(boardTable());
      results.appendChild(modelPanel());
    } else {
      results.appendChild(liveTable());
    }
  }

  function renderAll() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(controls());
    shell.appendChild(results);
    app.appendChild(shell);
    app.appendChild(dialog);
    app.setAttribute('aria-busy', 'false');
    renderResults();
  }

  readHash();
  renderAll();
  if (state.selected) openDetail(state.selected);
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
