/* Ad Engine tests — in-browser assertions. Runs against a fresh in-memory
   store (VE.emptyStore with storage disabled) so the seeded demo is untouched.
   Results render into #out on tests.html. */
(function () {
  'use strict';
  var VE = window.VE;
  var results = [];
  var passed = 0;
  var failed = 0;

  function check(name, cond, detail) {
    if (cond) { passed++; results.push('PASS — ' + name); }
    else { failed++; results.push('FAIL — ' + name + (detail ? ' (' + detail + ')' : '')); }
  }

  var SITE_TEXT = [
    'HOUSTON, WE\'RE TAKING THE PARTY TO SEA.',
    'September 16-20, 2027 · 4 nights, 5 days',
    'Carnival Horizon · Galveston to Cozumel',
    'Cabins from $668 per person',
    'Entertainment & Event Fee $88 per person — covers the private parties and events',
    '4 theme parties, one ship',
    'Mrz Vybe performing live',
    '28 years of Houston parties'
  ].join('\n');

  var store = VE.emptyStore({ storage: false });

  // --- Intake / extraction ---
  var claims = VE.extractClaims(SITE_TEXT, 'https://smecruise.com/');
  check('intake extracts the $88 fee', claims.some(function (c) { return c.value === '$88'; }), JSON.stringify(claims.map(function (c) { return c.value; })));
  check('intake extracts the Sep 16-20, 2027 dates', claims.some(function (c) { return c.value.indexOf('September 16-20, 2027') === 0; }));
  check('intake extracts the Carnival Horizon ship', claims.some(function (c) { return c.value === 'Carnival Horizon'; }));
  check('intake extracts cabins from $668', claims.some(function (c) { return c.value === '$668'; }));
  check('intake extracts 4 theme parties', claims.some(function (c) { return c.value === '4 theme parties'; }));
  check('intake extracts Mrz Vybe live', claims.some(function (c) { return c.value === 'Mrz Vybe performing live'; }));
  check('intake extracts 28 years of Houston parties', claims.some(function (c) { return c.value === '28 years of Houston parties'; }));
  check('intake never invents a claim', claims.every(function (c) { return SITE_TEXT.indexOf(c.value) !== -1 || c.kind === 'dates'; }));

  // --- Compliance: the check itself ---
  var study = VE.buildStudy({ url: 'https://smecruise.com/', claims: claims, name: 'Test Cruise' });
  store = VE.save(study, store);
  check('study stores numbers and priceValues', study.numbers.indexOf('88') !== -1 && study.priceValues.indexOf(88) !== -1, JSON.stringify(study.numbers));
  check('compliance passes clean copy', VE.checkCopy('Cabins from $668 per person. September 16-20, 2027.', study).ok);
  check('compliance bans non-refundable', !VE.checkCopy('The fee is non-refundable.', study).ok);
  check('compliance bans Non-Refundable in any case', !VE.checkCopy('NON-REFUNDABLE fee.', study).ok);
  check('compliance bans nonrefundable without a hyphen', !VE.checkCopy('nonrefundable', study).ok);
  check('compliance bans Carnival.com prices', !VE.checkCopy('See Carnival.com for fares.', study).ok);
  check('compliance bans $88 holds a cabin', !VE.checkCopy('The $88 holds your cabin.', study).ok);
  check('compliance bans holds-a-cabin $88 in either order', !VE.checkCopy('Pay $88 to hold a cabin.', study).ok);
  check('compliance bans an invented price', !VE.checkCopy('Cabins from $499 per person.', study).ok);
  check('compliance bans an invented count', !VE.checkCopy('Join 127 people booked already.', study).ok);
  check('compliance bans an invented testimonial', !VE.checkCopy('"Best cruise ever!" — Maria', study).ok);
  check('compliance bans first-person praise', !VE.checkCopy('I loved every minute of it.', study).ok);
  check('compliance bans the forbidden list', !VE.checkCopy('non-refundable', study).ok);

  // --- Generation: only verified claims and prices ---
  var gen = VE.generateAdSet(store, study.id, 'test-week');
  check('generation makes 4 variants', gen.variants.length === 4, String(gen.variants.length));
  check('generation covers facebook, instagram and website', ['facebook', 'instagram', 'website'].every(function (ch) { return gen.variants.some(function (v) { return v.channel === ch; }); }));
  check('every generated variant passes the compliance check', gen.variants.every(function (v) { return v.check.ok; }), JSON.stringify(gen.variants.map(function (v) { return v.check.violations; })));
  check('every generated variant carries full attribution', gen.variants.every(function (v) {
    return v.attribution && v.attribution.velo_program && v.attribution.velo_ad === v.id && v.attribution.utm_source === 'velo' && v.attribution.link.indexOf('velo_program=') !== -1;
  }));
  check('attribution link points at the business URL', gen.variants.every(function (v) { return v.attribution.link.indexOf('https://smecruise.com/?') === 0; }));

  // --- Scheduler: one week, one post a day, no double-booking ---
  var week = VE.buildWeek(store, gen.id, '2026-12-28');
  check('scheduler makes 7 slots', week.length === 7, String(week.length));
  check('scheduler covers Mon-Sun, one per day', (function () {
    var days = week.map(function (s) { return s.scheduledAt.slice(0, 10); });
    return new Set(days).size === 7;
  })());
  check('scheduler never double-books a channel at one time', (function () {
    var seen = {};
    return week.every(function (s) { var k = s.channel + '|' + s.scheduledAt; if (seen[k]) return false; seen[k] = true; return true; });
  })());
  check('queue has 7 entries with channel, payload and scheduled time', store.queue.length === 7 && store.queue.every(function (q) { return q.channel && q.payload && q.scheduledAt; }), String(store.queue.length));
  check('queue entries are held before approval', store.queue.every(function (q) { return q.status === 'held' && q.approved === false; }));
  check('queue payloads carry the connector', store.queue.every(function (q) { return q.connector === 'tiffany-connectors'; }));

  // --- Approval gate ---
  check('approval is refused while a variant fails the check', (function () {
    var bad = VE.generateAdSet(store, study.id, 'bad-week');
    bad.variants[0].check = { ok: false, violations: ['test'] };
    var r = VE.approve(store, bad.id);
    return r.ok === false && r.error.indexOf('check') !== -1;
  })());
  var appr = VE.approve(store, gen.id);
  check('approval flips the set and its queue to ready', appr.ok === true && store.queue.filter(function (q) { return q.adSetId === gen.id; }).every(function (q) { return q.status === 'ready' && q.approved === true; }));

  // --- Tendwell sync: dedupe, attribution, scoring ---
  var sync1 = VE.syncTendwell(store, [
    { id: 'tw-1', kind: 'signup', businessId: 'test', programId: 'velo-test-001', adId: 'fb-a', channel: 'facebook', email: 'a@example.invalid', createdAt: '2026-12-26T12:00:00-06:00' },
    { id: 'tw-2', kind: 'payment', transactionId: 'txn-1', businessId: 'test', programId: 'velo-test-001', adId: 'fb-a', channel: 'facebook', amountCents: 8800, status: 'succeeded', chargedAt: '2026-12-26T12:00:00-06:00' }
  ]);
  check('sync stores attributed records', sync1.added === 2, String(sync1.added));
  var sync2 = VE.syncTendwell(store, [
    { id: 'tw-1', kind: 'signup', businessId: 'test', programId: 'velo-test-001', adId: 'fb-a', channel: 'facebook', email: 'a@example.invalid', createdAt: '2026-12-26T12:00:00-06:00' },
    { id: 'tw-2', kind: 'payment', transactionId: 'txn-1', businessId: 'test', programId: 'velo-test-001', adId: 'fb-a', channel: 'facebook', amountCents: 8800, status: 'succeeded', chargedAt: '2026-12-26T12:00:00-06:00' }
  ]);
  check('sync dedupes by Tendwell id / transactionId, never merges', sync2.added === 0 && sync2.skipped === 2, JSON.stringify(sync2));
  check('sync rejects a record with no attribution', VE.syncTendwell(store, [{ id: 'tw-3', kind: 'signup' }]).added === 0);
  var rep = VE.report(store);
  check('scoreboard ranks by revenue first', rep.scoreboard[0].variantId === 'fb-a' && rep.scoreboard[0].revenueCents === 8800, JSON.stringify(rep.scoreboard));
  check('scoreboard counts the signup', rep.scoreboard[0].signups === 1);
  check('pattern readout comes from top ads only', rep.patterns.indexOf('fb-a') !== -1);

  // --- Group Office daily feed ---
  var daily = VE.groupOfficeDaily(store, '2026-12-26');
  check('daily feed carries ads run, per-channel, signups, best/worst', daily.adsRun === 0 && daily.signupsAttributed === 1 && daily.bestPerformer === 'fb-a');

  // --- Seed: the Cruise demo as committed ---
  var seedOk = false;
  var seed = null;
  try {
    var req = new XMLHttpRequest();
    req.open('GET', './seed-cruise.json', false);
    req.send(null);
    seed = JSON.parse(req.responseText);
    seedOk = req.status === 200;
  } catch (e) { seedOk = false; }
  check('seed file loads', seedOk);
  if (seed) {
    var seeded = VE.seedFrom(seed);
    check('seed field study has 5 competitors', seeded.fieldStudies[0] && seeded.fieldStudies[0].competitors.length === 5, String(seeded.fieldStudies[0] && seeded.fieldStudies[0].competitors.length));
    check('seed ad set has 4 variants across 3 channels', seeded.adSets[0].variants.length === 4 && new Set(seeded.adSets[0].variants.map(function (v) { return v.channel; })).size === 3);
    check('seed ad set starts draft / unapproved', seeded.adSets[0].status === 'draft' && seeded.adSets[0].approvedAt === null);
    check('seed queue has 7 entries, all held', seeded.queue.length === 7 && seeded.queue.every(function (q) { return q.status === 'held'; }), String(seeded.queue.length));
    check('seed demo signup is attributed to fb-a / facebook', seeded.tendwell.some(function (r) { return r.kind === 'signup' && r.adId === 'fb-a' && r.channel === 'facebook' && r.programId === 'velo-cruise-001'; }));
    check('seed demo payment is $88.00 succeeded', seeded.tendwell.some(function (r) { return r.kind === 'payment' && r.amountCents === 8800 && r.status === 'succeeded'; }));
    check('seed scoreboard shows fb-a with 1 signup and $88.00', (function () {
      var r = VE.report(seeded);
      var row = r.scoreboard.filter(function (x) { return x.variantId === 'fb-a'; })[0];
      return row && row.signups === 1 && row.revenueCents === 8800;
    })());
    check('seed variants re-verify clean on load', seeded.adSets[0].variants.every(function (v) { return VE.checkCopy(v.headline + ' ' + v.body, seeded.studies[0]).ok; }));
  }

  var lines = results.slice();
  lines.push('');
  lines.push(passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total.');
  lines.push(failed === 0 ? 'SUITE GREEN' : 'SUITE RED');
  var out = document.getElementById('out');
  out.textContent = lines.join('\n');
  out.className = failed === 0 ? 'pass' : 'fail';
})();
