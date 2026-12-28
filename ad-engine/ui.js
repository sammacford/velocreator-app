/* Ad Engine UI — renders the store into the module page. No dependencies.
   Every engine call goes through window.VE. The engine keeps its store in
   localStorage (key velo-ad-engine-v1) and its functions load and save it
   themselves; VE.save returns nothing, so this file never assigns its
   result — after a change it reloads with VE.load(). The UI works on the
   first business in the store; the seeded Cruise demo is that business. */
(function () {
  'use strict';
  var VE = window.VE;
  var view = document.getElementById('view');
  var tabsEl = document.getElementById('tabs');
  var store = VE.load();
  var current = 'intake';
  var pendingCompetitors = [];
  var pendingGaps = [];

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
  function money(cents) { return VE.money(cents); }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function card(title, lede, inner) {
    return '<section class="card"><h2>' + esc(title) + '</h2>' + (lede ? '<p class="lede">' + esc(lede) + '</p>' : '') + inner + '</section>';
  }
  function business() { return store.businesses[0] || null; }
  function prog() { return store.programs[0] || null; }
  function set() { return store.adSets[0] || null; }
  function study() { return store.studies[0] || null; }
  function field() { return store.fieldStudies[0] || null; }
  function reload() { store = VE.load(); }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'business'; }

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
    inner += '<form id="intakeForm">'
      + '<label for="bizName">Business name</label><input type="text" id="bizName" name="bizName" placeholder="The Houston Party Cruise" required>'
      + '<label for="siteUrl">Business website URL</label><input type="url" id="siteUrl" name="siteUrl" placeholder="https://example.com" required>'
      + '<label for="siteText">Paste the site text (Velo tries a live fetch first; when the browser blocks a cross-site fetch, it extracts from the paste instead — nothing is invented to fill the gap)</label>'
      + '<textarea id="siteText" name="siteText" placeholder="Paste the business\'s pages here…"></textarea>'
      + '<h3>Study details (confirmed from the site — these become the study facts)</h3>'
      + '<label for="headline">Headline</label><input type="text" id="headline" name="headline" placeholder="Houston, we\'re taking the party to sea.">'
      + '<label for="whatSells">What it sells</label><input type="text" id="whatSells" name="whatSells" placeholder="A 4-night Houston party cruise">'
      + '<label for="whoFor">Who it is for</label><input type="text" id="whoFor" name="whoFor" placeholder="Houston adults who want the party, not just the cabin">'
      + '<label for="fDates">Dates</label><input type="text" id="fDates" name="fDates" placeholder="September 16-20, 2027">'
      + '<label for="fShip">Ship</label><input type="text" id="fShip" name="fShip" placeholder="Carnival Horizon">'
      + '<label for="fRoute">Route</label><input type="text" id="fRoute" name="fRoute" placeholder="Galveston to Cozumel">'
      + '<label for="fFee">Fee</label><input type="text" id="fFee" name="fFee" placeholder="$88 Entertainment &amp; Event Fee">'
      + '<label for="fCabins">Cabins from</label><input type="text" id="fCabins" name="fCabins" placeholder="$668 per person">'
      + '<label for="fLive">Live act</label><input type="text" id="fLive" name="fLive" placeholder="Mrz Vybe performing live">'
      + '<label for="fParty">Theme parties</label><input type="text" id="fParty" name="fParty" placeholder="4 theme parties, one ship">'
      + '<label for="fExc">Excursion</label><input type="text" id="fExc" name="fExc" placeholder="Passion Island excursion at no additional charge">'
      + '<p><button class="go" type="submit">Study this business</button></p></form>'
      + '<p id="intakeMsg" class="muted small"></p>'
      + '<p><button class="ghost" id="resetBtn" type="button">Reset to the seeded Cruise demo</button></p>';
    view.innerHTML = card('Intake', 'A business puts its website into Velo. Velo fetches the pages and extracts the real offer.', inner);
    document.getElementById('intakeForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var msg = document.getElementById('intakeMsg');
      var name = document.getElementById('bizName').value.trim();
      var url = document.getElementById('siteUrl').value.trim();
      var pasted = document.getElementById('siteText').value;
      var biz;
      try { biz = VE.intake(name, url); }
      catch (e) { msg.textContent = 'Could not start intake: ' + e.message; return; }
      msg.textContent = 'Fetching ' + url + '…';
      VE.fetchSite(url).then(function (fetched) {
        var text = fetched.ok ? fetched.text : pasted;
        var from = fetched.ok ? 'the live fetch' : 'the pasted text';
        if (!String(text || '').trim()) { msg.textContent = 'No site text to study — the fetch was blocked and nothing was pasted. Paste the site pages and try again.'; return; }
        var claims = VE.extractClaims(text, url);
        if (!claims.length) { msg.textContent = 'The text gave no verifiable claims (no prices, dates, ship or places found). Paste more of the site and try again.'; return; }
        var meta = {
          sourceUrl: url,
          observedAt: todayISO(),
          observedBy: fetched.ok ? 'Live fetch of ' + url : 'Pasted site text',
          whatItSells: document.getElementById('whatSells').value.trim(),
          whoFor: document.getElementById('whoFor').value.trim(),
          headline: document.getElementById('headline').value.trim(),
          sellingPoints: [document.getElementById('fParty').value.trim(), document.getElementById('fExc').value.trim(), document.getElementById('fLive').value.trim()].filter(function (x) { return x; }),
          facts: {
            dates: document.getElementById('fDates').value.trim(),
            ship: document.getElementById('fShip').value.trim(),
            route: document.getElementById('fRoute').value.trim(),
            fee: document.getElementById('fFee').value.trim(),
            cabinsFrom: document.getElementById('fCabins').value.trim(),
            liveAct: document.getElementById('fLive').value.trim(),
            themeParties: document.getElementById('fParty').value.trim(),
            excursion: document.getElementById('fExc').value.trim()
          },
          forbidden: ['non-refundable']
        };
        try { VE.buildStudy(biz.id, meta, claims); }
        catch (e) { msg.textContent = 'Study failed: ' + e.message; return; }
        reload();
        msg.textContent = 'Studied ' + url + ' — ' + claims.length + ' claims extracted from ' + from + '. Next: record the field study, then generate the ad set.';
        current = 'study';
        render();
      });
    });
    document.getElementById('resetBtn').addEventListener('click', function () {
      VE.loadSeed().then(function (r) {
        reload();
        pendingCompetitors = [];
        pendingGaps = [];
        current = 'field';
        render();
      }).catch(function (e) {
        document.getElementById('intakeMsg').textContent = 'Could not load the seed: ' + e.message;
      });
    });
  }

  function renderField() {
    var f = field();
    var b = business();
    var inner = '';
    if (f) {
      inner += '<p><strong>Field:</strong> ' + esc(f.field) + '</p>';
      inner += f.competitors.map(function (c) {
        return '<div class="variant"><h4>' + esc(c.name) + '</h4>'
          + '<p><strong>What they sell:</strong> ' + esc(c.whatTheySell) + '</p>'
          + '<p><strong>Offer:</strong> ' + esc(c.offer) + '</p>'
          + '<p><strong>Angle:</strong> ' + esc(c.angle) + '</p>'
          + '<p><strong>Where they post:</strong> ' + esc((c.channels || []).join(', ')) + ' — <strong>how often:</strong> ' + esc(c.cadence) + '</p>'
          + '<p class="claim">Sources: ' + (c.sources || []).map(function (s) { return '<a href="' + esc(s) + '" target="_blank" rel="noopener">' + esc(s) + '</a>'; }).join(' · ') + '</p>'
          + (c.notes ? '<p class="claim">' + esc(c.notes) + '</p>' : '') + '</div>';
      }).join('');
      inner += '<h3>Where the field leaves room</h3><ul>' + f.gaps.map(function (g) { return '<li><strong>' + esc(g.gap) + '</strong><br><span class="claim">Evidence: ' + esc(g.evidence) + '</span></li>'; }).join('') + '</ul>';
      inner += '<h3>Beat plan</h3><p>' + esc(f.beatPlan) + '</p>';
    } else {
      inner += '<p class="muted">No field study yet for this business.</p>';
    }
    if (b) {
      inner += '<h3>Record a field study</h3><p class="muted small">Study the top sellers before Velo creates a single ad. Add each competitor with its sources — every field claim is sourced from something visible. Nothing invented.</p>'
        + '<label for="fieldDesc">Field</label><input type="text" id="fieldDesc" placeholder="Houston / Galveston party-cruise sellers aimed at the same audience">'
        + '<h3>Competitor</h3>'
        + '<label for="compName">Name</label><input type="text" id="compName">'
        + '<label for="compSite">Site</label><input type="text" id="compSite" placeholder="https://…">'
        + '<label for="compOffer">Offer — what they are running right now</label><input type="text" id="compOffer">'
        + '<label for="compAngle">Angle</label><input type="text" id="compAngle">'
        + '<label for="compChannels">Where they post (comma-separated)</label><input type="text" id="compChannels" placeholder="website, Facebook, Instagram">'
        + '<label for="compCadence">How often</label><input type="text" id="compCadence" placeholder="roughly monthly announcement bursts">'
        + '<label for="compSources">Sources (comma-separated URLs)</label><input type="text" id="compSources">'
        + '<label for="compNotes">Notes</label><input type="text" id="compNotes">'
        + '<p><button class="ghost" id="addCompBtn" type="button">Add this competitor</button></p><ul id="compList">' + pendingCompetitors.map(function (c) { return '<li>' + esc(c.name) + ' — ' + esc(c.site) + '</li>'; }).join('') + '</ul>'
        + '<h3>Gap in the field</h3>'
        + '<label for="gapText">Gap</label><input type="text" id="gapText">'
        + '<label for="gapEvidence">Evidence</label><input type="text" id="gapEvidence">'
        + '<p><button class="ghost" id="addGapBtn" type="button">Add this gap</button></p><ul id="gapList">' + pendingGaps.map(function (g) { return '<li>' + esc(g.gap) + '</li>'; }).join('') + '</ul>'
        + '<label for="beatPlan">Beat plan — how the ads beat what the field is doing</label><textarea id="beatPlan"></textarea>'
        + '<p><button class="go" id="saveFieldBtn" type="button">Save field study</button></p><p id="fieldMsg" class="muted small"></p>';
    }
    view.innerHTML = card('Field study — the top sellers first', 'Before Velo creates a single ad, it studies the competition. Every claim here is sourced from something visible.', inner);
    var addComp = document.getElementById('addCompBtn');
    if (addComp) addComp.addEventListener('click', function () {
      var c = {
        name: document.getElementById('compName').value.trim(),
        site: document.getElementById('compSite').value.trim(),
        whatTheySell: document.getElementById('compOffer').value.trim(),
        audience: '',
        offer: document.getElementById('compOffer').value.trim(),
        angle: document.getElementById('compAngle').value.trim(),
        channels: document.getElementById('compChannels').value.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x; }),
        cadence: document.getElementById('compCadence').value.trim(),
        sources: document.getElementById('compSources').value.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x; }),
        notes: document.getElementById('compNotes').value.trim()
      };
      var msg = document.getElementById('fieldMsg');
      if (!c.name || !c.site || !c.offer || !c.angle || !c.sources.length) { msg.textContent = 'A competitor needs a name, its site, its offer, its angle, and its sources.'; return; }
      pendingCompetitors.push(c);
      document.getElementById('compList').innerHTML += '<li>' + esc(c.name) + ' — ' + esc(c.site) + '</li>';
      ['compName', 'compSite', 'compOffer', 'compAngle', 'compChannels', 'compCadence', 'compSources', 'compNotes'].forEach(function (id) { document.getElementById(id).value = ''; });
      msg.textContent = '';
    });
    var addGap = document.getElementById('addGapBtn');
    if (addGap) addGap.addEventListener('click', function () {
      var g = { id: 'gap-' + (pendingGaps.length + 1), gap: document.getElementById('gapText').value.trim(), evidence: document.getElementById('gapEvidence').value.trim() };
      if (!g.gap) return;
      pendingGaps.push(g);
      document.getElementById('gapList').innerHTML += '<li>' + esc(g.gap) + '</li>';
      document.getElementById('gapText').value = '';
      document.getElementById('gapEvidence').value = '';
    });
    var saveField = document.getElementById('saveFieldBtn');
    if (saveField) saveField.addEventListener('click', function () {
      var msg = document.getElementById('fieldMsg');
      try {
        VE.buildFieldStudy(b.id, document.getElementById('fieldDesc').value.trim(), pendingCompetitors, pendingGaps, document.getElementById('beatPlan').value.trim());
      } catch (e) { msg.textContent = 'Could not save the field study: ' + e.message; return; }
      pendingCompetitors = [];
      pendingGaps = [];
      reload();
      render();
    });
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
      + '<p class="muted small">Source: ' + esc(s.sourceUrl) + ' — ' + esc(s.observedBy) + '. Forbidden in ads: ' + s.forbidden.map(esc).join(', ') + '. Verified numbers: ' + s.numbers.map(esc).join(', ') + '. Verified prices: ' + s.priceValues.map(function (p) { return '$' + p; }).join(', ') + '.</p>';
    view.innerHTML = card('Offer study — ' + (business() ? business().name : ''), 'The stored study of the business. Nothing invented — no claim that is not on the site or in the program\'s verified facts.', inner);
  }

  function renderAds() {
    var s = set();
    var st = study();
    var fs = field();
    if (!s) {
      var missing = [];
      if (!st) missing.push('an offer study (Intake tab)');
      if (!fs) missing.push('a field study (Field study tab)');
      var inner = '<p class="muted">No ad set yet.</p>';
      if (missing.length) {
        inner += '<p>Generate an ad set once the business has ' + missing.join(' and ') + ' — nobody builds until the field is studied.</p>';
      } else {
        inner += '<form id="genForm"><label for="campaignName">Campaign name</label><input type="text" id="campaignName" value="week-1"><p><label><input type="checkbox" id="spanishFirst"> Spanish-first brief — the creative is written Spanish-first, and the Eureka baseline checklist attaches to the brief</label></p><p><button class="go" type="submit">Generate ad set</button></p></form><p id="genMsg" class="muted small"></p>';
      }
      view.innerHTML = card('Ad sets', 'Copy variants plus creative direction, sized for Facebook Page, Instagram, and the promo slot on the business\'s own website.', inner);
      var genForm = document.getElementById('genForm');
      if (genForm) genForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var msg = document.getElementById('genMsg');
        var b = business();
        var program = prog();
        try {
          if (!program) {
            program = VE.createProgram(b.id, {
              name: b.name + ' — Velo program',
              inviteCode: slug(b.name),
              referralCode: slug(b.name),
              rung: 'internal',
              serviceChargeCents: 0,
              touchpoints: {
                calls: { system: 'Samo', route: 'Samo profile — ' + b.name, note: "Calls the ads generate route to the business's Samo profile." },
                messages: { system: 'AnswerGate', route: 'AnswerGate queue — ' + b.name, note: 'Messages route to its AnswerGate queue.' }
              }
            });
          }
          VE.generateAdSet(st.id, fs.id, program.id, document.getElementById('campaignName').value.trim() || 'week-1', { spanishFirst: document.getElementById('spanishFirst').checked });
        } catch (e) { msg.textContent = 'Could not generate: ' + e.message; return; }
        reload();
        render();
      });
      return;
    }
    var inner2 = '<p>Ad set <strong>' + esc(s.name) + '</strong> — ' + (s.status === 'approved' ? '<span class="pill ok">Approved by Sam' + (s.approvedAt ? ' · ' + esc(s.approvedAt) : '') + '</span>' : '<span class="pill held">Draft — not approved. Nothing fires until Sam approves.</span>') + '</p>';
    if (s.spanishFirst) {
      inner2 += '<p><span class="pill ok">Spanish-first baseline</span> <span class="muted small">Creative written Spanish-first — the Spanish is the original, never a translation. Baseline checklist (Eureka take):</span></p><ul>' + ((s.spanishFirstBaseline && s.spanishFirstBaseline.checklist) || []).map(function (item) { return '<li>' + esc(item) + '</li>'; }).join('') + '</ul>';
    } else {
      inner2 += '<p><button class="ghost" id="sfBtn" type="button">Mark this brief Spanish-first</button> <span class="muted small">Attaches the Eureka baseline checklist to the brief. Marking changes no status and no queue entry.</span></p><p id="sfMsg" class="muted small"></p>';
    }
    inner2 += s.variants.map(function (v) {
      return '<div class="variant"><h4>' + esc(v.id) + ' · ' + esc(v.channel) + ' · ' + esc(v.kind) + ' ' + (v.check && v.check.ok ? '<span class="pill ok">check passed</span>' : '<span class="pill bad">check failed</span>') + '</h4>'
        + '<p><strong>' + esc(v.headline) + '</strong></p><p>' + esc(v.body) + '</p>'
        + '<p>CTA: ' + esc(v.cta) + ' · Creative: ' + esc(v.creative) + '</p>'
        + '<p class="claim">Built to beat the field: ' + esc(v.beatsField) + '</p>'
        + '<p class="claim">Attribution link: <code>' + esc(typeof v.attribution === 'string' ? v.attribution : (v.attribution && v.attribution.link)) + '</code></p></div>';
    }).join('');
    if (s.status !== 'approved') {
      inner2 += '<p><button class="approve" id="approveBtn">Approve this ad set (Sam)</button> <span class="muted small">Approval flips the queued posts from held to ready. Nothing posts on its own — the queue fires through Tiffany\'s connectors.</span></p><p id="approveMsg" class="muted small"></p>';
    }
    view.innerHTML = card('Ad sets', 'Copy variants plus creative direction, sized for Facebook Page, Instagram, and the promo slot on the business\'s own website. Every variant passed the compliance check before it could be approved.', inner2);
    var btn = document.getElementById('approveBtn');
    if (btn) btn.addEventListener('click', function () {
      try { VE.approveAdSet(s.id); }
      catch (e) { document.getElementById('approveMsg').textContent = 'Could not approve: ' + e.message; return; }
      reload();
      render();
    });
    var sfBtn = document.getElementById('sfBtn');
    if (sfBtn) sfBtn.addEventListener('click', function () {
      try { VE.markSpanishFirst(s.id); }
      catch (e) { document.getElementById('sfMsg').textContent = 'Could not mark: ' + e.message; return; }
      reload();
      render();
    });
  }

  function renderSchedule() {
    var s = set();
    if (!s) { view.innerHTML = card('Schedule', '', '<p class="muted">No ad set yet — generate one first.</p>'); return; }
    var inner = '';
    if (!store.schedule.length) {
      inner += '<form id="weekForm"><label for="monday">Week starting (Monday)</label><input type="text" id="monday" value="2026-12-28"><p><button class="go" type="submit">Build the week</button></p></form><p id="weekMsg" class="muted small"></p>';
    } else {
      inner += '<table><thead><tr><th>When (America/Chicago)</th><th>Channel</th><th>Ad</th></tr></thead><tbody>'
        + store.schedule.map(function (sl) {
          return '<tr><td>' + esc(fmtTime(sl.scheduledAt)) + '</td><td>' + esc(sl.channel) + '</td><td>' + esc(sl.variantId) + '</td></tr>';
        }).join('') + '</tbody></table>'
        + '<p class="muted small">One week, one post a day — the owner can see it and Velo works from it.</p>';
    }
    view.innerHTML = card('Posting calendar', 'Which ad, which channel, which day and time.', inner);
    var weekForm = document.getElementById('weekForm');
    if (weekForm) weekForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      try { VE.buildWeek(s.id, document.getElementById('monday').value.trim()); }
      catch (e) { document.getElementById('weekMsg').textContent = 'Could not build the week: ' + e.message; return; }
      reload();
      render();
    });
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
    var b = business();
    if (!b) { view.innerHTML = card('Results', '', '<p class="muted">No business yet — run Intake first.</p>'); return; }
    var rep = VE.report(b.id);
    var inner = '<p class="lede">Scored from Tendwell records — leads, signups, and payment status from Stripe. Ranked by revenue, then signups, then leads. Pattern readout comes from the top ads only.</p>';
    inner += '<p>Totals: ' + rep.totals.leads + ' leads · ' + rep.totals.signups + ' signups · ' + money(rep.totals.paidCents) + ' revenue · ' + rep.postedCount + ' ads posted.</p>';
    inner += '<table><thead><tr><th>Ad</th><th>Channel</th><th>Leads</th><th>Signups</th><th>Revenue</th></tr></thead><tbody>'
      + rep.perAd.map(function (row) {
        return '<tr><td>' + esc(row.adId) + '</td><td>' + esc(row.channel) + '</td><td>' + row.leads + '</td><td>' + row.signups + '</td><td>' + money(row.paidCents) + '</td></tr>';
      }).join('') + '</tbody></table>';
    inner += '<h3>Tendwell records</h3>';
    if (!store.tendwell.length) { inner += '<p class="muted">No results yet — nothing has posted.</p>'; }
    inner += '<table><thead><tr><th>Kind</th><th>Ad / channel</th><th>Amount</th><th>Source</th></tr></thead><tbody>'
      + store.tendwell.map(function (r) {
        return '<tr><td>' + esc(r.kind) + (r.source === 'demo-seed' ? ' <span class="pill held">DEMO</span>' : '') + '</td><td>' + esc(r.adId) + ' / ' + esc(r.channel) + '</td><td>' + (r.amountCents != null ? money(r.amountCents) + ' · ' + esc(r.status || '') : '—') + '</td><td class="small">' + esc(r.source) + ' · Tendwell ' + esc(r.tendwellId || '') + (r.transactionId ? ' · txn ' + esc(r.transactionId) : '') + '<br><span class="muted">' + esc(r.note || '') + '</span></td></tr>';
      }).join('') + '</tbody></table>';
    inner += '<h3>Pattern readout</h3><p>' + esc(rep.pattern.summary) + '</p>';
    var p = prog();
    if (p && p.touchpoints) {
      inner += '<h3>Touchpoints</h3><p>Calls the ads generate route to the business\'s <strong>Samo</strong> profile (' + esc(p.touchpoints.calls.route) + '). Messages route to its <strong>AnswerGate</strong> queue (' + esc(p.touchpoints.messages.route) + ').</p>';
    }
    view.innerHTML = card('Results', 'What ran, where, when — and what it brought back, attributed to the ad that did it.', inner);
  }

  function renderOffice() {
    var b = business();
    if (!b) { view.innerHTML = card('Group Office — daily results', '', '<p class="muted">No business yet — run Intake first.</p>'); return; }
    var d = VE.groupOfficeDaily(b.id, todayISO());
    var best = d.bestPerformer ? d.bestPerformer.adId + ' (' + d.bestPerformer.channel + ', ' + money(d.bestPerformer.revenueCents) + ', ' + d.bestPerformer.signups + ' signups)' : 'none yet';
    var worst = d.worstPerformer ? d.worstPerformer.adId + ' (' + d.worstPerformer.channel + ', ' + money(d.worstPerformer.revenueCents) + ', ' + d.worstPerformer.signups + ' signups)' : 'none yet';
    var inner = '<p><strong>Date:</strong> ' + esc(d.date) + ' · <strong>Business:</strong> ' + esc(d.business) + ' · <strong>Program:</strong> ' + esc(d.programId) + '</p>'
      + '<p>Ads run: ' + d.adsRun + ' · Signups attributed: ' + d.signupsAttributed + ' · Best performer: ' + esc(best) + ' · Worst performer: ' + esc(worst) + '</p>'
      + '<h3>Per channel</h3><table><thead><tr><th>Channel</th><th>Ads posted</th><th>Leads</th><th>Signups</th><th>Revenue</th></tr></thead><tbody>'
      + Object.keys(d.perChannel).map(function (ch) {
        var c = d.perChannel[ch];
        return '<tr><td>' + esc(ch) + '</td><td>' + c.posted + '</td><td>' + c.leads + '</td><td>' + c.signups + '</td><td>' + money(c.revenueCents) + '</td></tr>';
      }).join('') + '</tbody></table>'
      + '<p class="muted small">Tendwell sync: ' + esc(d.tendwellSync.source) + ' · ' + d.tendwellSync.records + ' records · Touchpoints: ' + esc(d.touchpoints ? JSON.stringify(d.touchpoints) : '—') + '</p>'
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
