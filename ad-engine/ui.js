/* Ad Engine UI — renders the store into the module page. No dependencies. */
(function () {
  'use strict';
  var VE = window.VE;
  var view = document.getElementById('view');
  var tabsEl = document.getElementById('tabs');
  var store = VE.load();
  var current = 'intake';

  var TABS = [
    ['intake', 'Intake'],
    ['field', 'Field study'],
    ['study', 'Offer study'],
    ['ads', 'Ad sets'],
    ['schedule', 'Schedule'],
    ['queue', 'Queue'],
    ['results', 'Results'],
    ['office', 'Group Office']
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtTime(iso) {
    try {
      return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    } catch (e) { return iso; }
  }
  function money(cents) { return '$' + (cents / 100).toFixed(2); }
  function card(title, lede, inner) {
    return '<section class="card"><h2>' + esc(title) + '</h2>' + (lede ? '<p class="lede">' + esc(lede) + '</p>' : '') + inner + '</section>';
  }
  function business() { return store.businesses[0] || null; }
  function set() { return store.adSets[0] || null; }
  function study() { return store.studies[0] || null; }
  function field() { return store.fieldStudies[0] || null; }

  function renderTabs() {
    tabsEl.innerHTML = TABS.map(function (t) {
      return '<button data-tab="' + t[0] + '" aria-pressed="' + (current === t[0]) + '">' + esc(t[1]) + '</button>';
    }).join('');
    Array.prototype.forEach.call(tabsEl.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () { current = b.getAttribute('data-tab'); render(); });
    });
  }

  function renderIntake() {
    var b = business();
    var inner = '';
    if (b) {
      inner += '<p><strong>' + esc(b.name) + '</strong> — <a href="' + esc(b.url) + '" target="_blank" rel="noopener">' + esc(b.url) + '</a></p>'
        + '<p class="muted small">Intake read ' + esc(b.createdAt || '') + '. Velo fetched the site and extracted the offer into the study — nothing invented, every claim carries its source.</p>';
    }
    inner += '<form id="intakeForm"><label for="siteUrl">Business website URL</label>'
      + '<input type="url" id="siteUrl" name="siteUrl" placeholder="https://example.com" required>'
      + '<label for="siteText">Paste the site text (Velo fetches the site when it can; when the browser blocks a cross-site fetch, paste the pages here and Velo extracts from the paste)</label>'
      + '<textarea id="siteText" name="siteText" placeholder="Paste the business\'s pages here…"></textarea>'
      + '<p><button class="go" type="submit">Study this business</button></p></form>'
      + '<p id="intakeMsg" class="muted small"></p>'
      + '<p><button class="ghost" id="resetBtn" type="button">Reset to the seeded Cruise demo</button></p>';
    view.innerHTML = card('Intake', 'A business puts its website into Velo. Velo fetches the pages and extracts the real offer.', inner);
    document.getElementById('intakeForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var url = document.getElementById('siteUrl').value.trim();
      var text = document.getElementById('siteText').value;
      var msg = document.getElementById('intakeMsg');
      VE.intake(store, url, text).then(function (r) {
        store = VE.save(store);
        msg.textContent = r.ok
          ? 'Studied ' + url + ' — ' + r.claims.length + ' claims extracted from ' + (r.fromFetch ? 'the live fetch' : 'the pasted text') + '. See the Offer study tab.'
          : 'Could not study that site: ' + r.error + '. Paste the site text and try again.';
        if (r.ok) { current = 'study'; render(); }
      });
    });
    document.getElementById('resetBtn').addEventListener('click', function () {
      fetch('./seed-cruise.json').then(function (r) { return r.json(); }).then(function (seed) {
        store = VE.seedFrom(seed);
        VE.save(store);
        current = 'field';
        render();
      });
    });
  }

  function renderField() {
    var f = field();
    if (!f) { view.innerHTML = card('Field study', '', '<p class="muted">No field study yet — run Intake first.</p>'); return; }
    var inner = '<p><strong>Field:</strong> ' + esc(f.field) + '</p>';
    inner += f.competitors.map(function (c) {
      return '<div class="variant"><h4>' + esc(c.name) + '</h4>'
        + '<p><strong>What they sell:</strong> ' + esc(c.whatTheySell) + '</p>'
        + '<p><strong>Offer:</strong> ' + esc(c.offer) + '</p>'
        + '<p><strong>Angle:</strong> ' + esc(c.angle) + '</p>'
        + '<p><strong>Where they post:</strong> ' + esc(c.channels.join(', ')) + ' — <strong>how often:</strong> ' + esc(c.cadence) + '</p>'
        + '<p class="claim">Sources: ' + c.sources.map(function (s) { return '<a href="' + esc(s) + '" target="_blank" rel="noopener">' + esc(s) + '</a>'; }).join(' · ') + '</p>'
        + (c.notes ? '<p class="claim">' + esc(c.notes) + '</p>' : '') + '</div>';
    }).join('');
    inner += '<h3>Where the field leaves room</h3><ul>' + f.gaps.map(function (g) { return '<li><strong>' + esc(g.gap) + '</strong><br><span class="claim">Evidence: ' + esc(g.evidence) + '</span></li>'; }).join('') + '</ul>';
    inner += '<h3>Beat plan</h3><p>' + esc(f.beatPlan) + '</p>';
    view.innerHTML = card('Field study — the top sellers first', 'Before Velo creates a single ad, it studies the competition. Every claim here is sourced from something visible.', inner);
  }

  function renderStudy() {
    var s = study();
    if (!s) { view.innerHTML = card('Offer study', '', '<p class="muted">No study yet — run Intake first.</p>'); return; }
    var inner = '<p><strong>What it sells:</strong> ' + esc(s.whatItSells) + '</p>'
      + '<p><strong>Who it is for:</strong> ' + esc(s.whoFor) + '</p>'
      + '<p><strong>Headline:</strong> ' + esc(s.headline) + '</p>'
      + '<h3>Strongest selling points</h3><ul>' + s.sellingPoints.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>'
      + '<h3>Verified claims</h3><table><thead><tr><th>Claim</th><th>Source</th><th>Observed</th></tr></thead><tbody>'
      + s.claims.map(function (c) {
        return '<tr><td>' + esc(c.exact) + (c.volatile ? ' <span class="pill held">volatile — changes daily, never used in ads</span>' : '') + '</td><td class="small">' + esc(c.source) + '</td><td class="small">' + esc(c.observedAt) + '</td></tr>';
      }).join('') + '</tbody></table>'
      + '<p class="muted small">Source: ' + esc(s.sourceUrl) + ' — ' + esc(s.observedBy) + '. Forbidden in ads: ' + s.forbidden.map(esc).join(', ') + '.</p>';
    view.innerHTML = card('Offer study — ' + (business() ? business().name : ''), 'The stored study of the business. Nothing invented — no claim that is not on the site or in the program\'s verified facts.', inner);
  }

  function renderAds() {
    var s = set();
    if (!s) { view.innerHTML = card('Ad sets', '', '<p class="muted">No ad set yet — run Intake first.</p>'); return; }
    var inner = '<p>Ad set <strong>' + esc(s.name) + '</strong> — ' + (s.status === 'approved' ? '<span class="pill ok">Approved by Sam' + (s.approvedAt ? ' · ' + esc(s.approvedAt) : '') + '</span>' : '<span class="pill held">Draft — not approved. Nothing fires until Sam approves.</span>') + '</p>';
    inner += s.variants.map(function (v) {
      return '<div class="variant"><h4>' + esc(v.id) + ' · ' + esc(v.channel) + ' · ' + esc(v.kind) + ' ' + (v.check && v.check.ok ? '<span class="pill ok">check passed</span>' : '<span class="pill bad">check failed</span>') + '</h4>'
        + '<p><strong>' + esc(v.headline) + '</strong></p><p>' + esc(v.body) + '</p>'
        + '<p>CTA: ' + esc(v.cta) + ' · Creative: ' + esc(v.creative) + '</p>'
        + '<p class="claim">Built to beat the field: ' + esc(v.beatsField) + '</p>'
        + '<p class="claim">Attribution link: <code>' + esc(v.attribution.link) + '</code></p></div>';
    }).join('');
    if (s.status !== 'approved') {
      inner += '<p><button class="approve" id="approveBtn">Approve this ad set (Sam)</button> <span class="muted small">Approval flips the queued posts from held to ready. Nothing posts on its own — the queue fires through Tiffany\'s connectors.</span></p>';
    }
    view.innerHTML = card('Ad sets', 'Copy variants plus creative direction, sized for Facebook Page, Instagram, and the promo slot on the business\'s own website. Every variant passed the compliance check before it could be approved.', inner);
    var btn = document.getElementById('approveBtn');
    if (btn) btn.addEventListener('click', function () {
      VE.approve(store, s.id);
      store = VE.save(store);
      render();
    });
  }

  function renderSchedule() {
    if (!store.schedule.length) { view.innerHTML = card('Schedule', '', '<p class="muted">No schedule yet.</p>'); return; }
    var inner = '<table><thead><tr><th>When (America/Chicago)</th><th>Channel</th><th>Ad</th></tr></thead><tbody>'
      + store.schedule.map(function (sl) {
        return '<tr><td>' + esc(fmtTime(sl.scheduledAt)) + '</td><td>' + esc(sl.channel) + '</td><td>' + esc(sl.variantId) + '</td></tr>';
      }).join('') + '</tbody></table>'
      + '<p class="muted small">One week, one post a day — the owner can see it and Velo works from it.</p>';
    view.innerHTML = card('Posting calendar', 'Which ad, which channel, which day and time.', inner);
  }

  function renderQueue() {
    if (!store.queue.length) { view.innerHTML = card('Queue', '', '<p class="muted">Nothing queued yet.</p>'); return; }
    var inner = '<table><thead><tr><th>When</th><th>Channel</th><th>Ad</th><th>Status</th><th>Payload</th></tr></thead><tbody>'
      + store.queue.map(function (q) {
        return '<tr><td>' + esc(fmtTime(q.scheduledAt)) + '</td><td>' + esc(q.channel) + '</td><td>' + esc(q.variantId) + '</td>'
          + '<td>' + (q.status === 'ready' ? '<span class="pill ok">ready</span>' : q.status === 'posted' ? '<span class="pill ok">posted</span>' : '<span class="pill held">held — awaiting approval</span>') + '</td>'
          + '<td class="small"><details><summary>payload</summary><pre>' + esc(JSON.stringify(q.payload, null, 2)) + '</pre></details><p class="small muted">Connector: ' + esc(q.connector) + '. ' + esc(q.note) + '</p></td></tr>';
      }).join('') + '</tbody></table>';
    view.innerHTML = card('Posting queue', 'Each queued post carries its channel, its payload, and its scheduled time, ready to fire through Tiffany\'s connectors.', inner);
  }

  function renderResults() {
    var rep = VE.report(store);
    var inner = '<p class="lede">Scored from Tendwell records — leads, signups, and payment status from Stripe. Ranked by revenue, then signups, then leads. Pattern readout comes from the top ads only.</p>';
    inner += '<table><thead><tr><th>Ad</th><th>Channel</th><th>Leads</th><th>Signups</th><th>Revenue</th></tr></thead><tbody>'
      + rep.scoreboard.map(function (row) {
        return '<tr><td>' + esc(row.variantId) + '</td><td>' + esc(row.channel) + '</td><td>' + row.leads + '</td><td>' + row.signups + '</td><td>' + money(row.revenueCents) + '</td></tr>';
      }).join('') + '</tbody></table>';
    inner += '<h3>Tendwell records</h3>';
    if (!store.tendwell.length) { inner += '<p class="muted">No results yet — nothing has posted.</p>'; }
    inner += '<table><thead><tr><th>Kind</th><th>Ad / channel</th><th>Amount</th><th>Source</th></tr></thead><tbody>'
      + store.tendwell.map(function (r) {
        return '<tr><td>' + esc(r.kind) + (r.source === 'demo-seed' ? ' <span class="pill held">DEMO</span>' : '') + '</td><td>' + esc(r.adId) + ' / ' + esc(r.channel) + '</td><td>' + (r.amountCents != null ? money(r.amountCents) + ' · ' + esc(r.status || '') : '—') + '</td><td class="small">' + esc(r.source) + ' · Tendwell ' + esc(r.tendwellId || '') + (r.transactionId ? ' · txn ' + esc(r.transactionId) : '') + '<br><span class="muted">' + esc(r.note || '') + '</span></td></tr>';
      }).join('') + '</tbody></table>';
    inner += '<h3>Pattern readout</h3><p>' + esc(rep.patterns) + '</p>';
    var p = (store.programs && store.programs[0]) || null;
    if (p && p.touchpoints) {
      inner += '<h3>Touchpoints</h3><p>Calls the ads generate route to the business\'s <strong>Samo</strong> profile (' + esc(p.touchpoints.calls.route) + '). Messages route to its <strong>AnswerGate</strong> queue (' + esc(p.touchpoints.messages.route) + ').</p>';
    }
    view.innerHTML = card('Results', 'What ran, where, when — and what it brought back, attributed to the ad that did it.', inner);
  }

  function renderOffice() {
    var d = VE.groupOfficeDaily(store, '2026-12-26');
    var inner = '<p><strong>Date:</strong> ' + esc(d.date) + ' · <strong>Business:</strong> ' + esc(d.business) + ' · <strong>Program:</strong> ' + esc(d.programId) + '</p>'
      + '<p>Ads run: ' + d.adsRun + ' · Signups attributed: ' + d.signupsAttributed + ' · Best performer: ' + esc(d.bestPerformer || 'none yet') + ' · Worst performer: ' + esc(d.worstPerformer || 'none yet') + '</p>'
      + '<h3>Per channel</h3><table><thead><tr><th>Channel</th><th>Ads run</th><th>Signups</th><th>Revenue</th></tr></thead><tbody>'
      + Object.keys(d.perChannel).map(function (ch) {
        var c = d.perChannel[ch];
        return '<tr><td>' + esc(ch) + '</td><td>' + c.adsRun + '</td><td>' + c.signups + '</td><td>' + money(c.revenueCents) + '</td></tr>';
      }).join('') + '</tbody></table>'
      + '<p class="muted small">Tendwell sync: ' + esc(d.tendwellSync) + ' · Touchpoints: ' + esc(d.touchpoints) + '</p>'
      + '<h3>Daily report payload (Group Office)</h3><pre>' + esc(JSON.stringify(d, null, 2)) + '</pre>';
    view.innerHTML = card('Group Office — daily results', 'Velo\'s daily results write to Velo\'s company page report, the standing route.', inner);
  }

  function render() {
    renderTabs();
    if (current === 'intake') renderIntake();
    else if (current === 'field') renderField();
    else if (current === 'study') renderStudy();
    else if (current === 'ads') renderAds();
    else if (current === 'schedule') renderSchedule();
    else if (current === 'queue') renderQueue();
    else if (current === 'results') renderResults();
    else renderOffice();
  }

  render();
})();
