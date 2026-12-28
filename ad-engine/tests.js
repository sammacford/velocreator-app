/* Ad Engine tests — in-browser assertions against the real engine API.
   The engine keeps its store in localStorage (key velo-ad-engine-v1), so
   the suite saves the current store first, resets, runs, and restores it
   at the end — the seeded demo is untouched. Results render into #out. */
(async function () {
   
  'use strict';
  var VE = window.VE;
  var LS = 'velo-ad-engine-v1';
  var results = [];
  var passed = 0;
  var failed = 0;

  function check(name, cond, detail) {
    if (cond) { passed++; results.push('PASS — ' + name); }
    else { failed++; results.push('FAIL — ' + name + (detail ? ' (' + detail + ')' : '')); }
  }
  function throws(fn) { try { fn(); return false; } catch (e) { return true; } }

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

  var SRC = 'https://smecruise.com/';
  function cl(kind, value, exact) { return { kind: kind, value: value, exact: exact, source: SRC, observedAt: '2026-12-26', volatile: false }; }

  var savedRaw = null;
  try { savedRaw = localStorage.getItem(LS); } catch (e) {}
  function restore() {
    try {
      if (savedRaw === null) localStorage.removeItem(LS);
      else localStorage.setItem(LS, savedRaw);
    } catch (e) {}
  }

  try {
    VE.reset();

    // --- Intake ---
    var biz = VE.intake('Test Cruise', 'https://smecruise.com/');
    check('intake creates a business with an id', biz && biz.id.indexOf('biz-') === 0 && biz.name === 'Test Cruise');
    check('intake refuses an empty name', throws(function () { VE.intake('', 'https://smecruise.com/'); }));
    check('intake refuses a URL without http', throws(function () { VE.intake('X', 'smecruise.com'); }));

    // --- Extraction (regex-based: prices, dates, ships, places) ---
    var claims = VE.extractClaims(SITE_TEXT, SRC);
    check('extraction finds the $88 fee', claims.some(function (c) { return c.value === '$88'; }));
    check('extraction finds cabins from $668', claims.some(function (c) { return c.value === '$668'; }));
    check('extraction finds the Sep 16-20, 2027 dates', claims.some(function (c) { return c.value === 'September 16-20, 2027'; }));
    check('extraction finds the Carnival Horizon ship', claims.some(function (c) { return c.value === 'Carnival Horizon'; }));
    check('extraction finds Galveston and Cozumel', claims.some(function (c) { return c.value === 'Galveston'; }) && claims.some(function (c) { return c.value === 'Cozumel'; }));
    check('extraction never invents a claim', claims.every(function (c) { return SITE_TEXT.indexOf(c.value) !== -1; }));
    check('extraction covers prices, dates, ships and places only', claims.every(function (c) { return ['price', 'dates', 'ship', 'place'].indexOf(c.kind) !== -1; }));

    // --- Offer study (verified claims, hand-checked like the seed) ---
    var studyClaims = [
      cl('dates', 'September 16-20, 2027', 'September 16-20, 2027 · 4 nights, 5 days'),
      cl('ship', 'Carnival Horizon', 'Carnival Horizon'),
      cl('place', 'Galveston to Cozumel', 'Galveston to Cozumel, Mexico, and back to Galveston'),
      cl('price', '$88', '$88 Entertainment & Event Fee per person — covers the private parties and events'),
      cl('price', '$668', 'Cabins from $668 per person (Interior); Ocean View from $788; Balcony from $896; Suite from $1,333; per person, double occupancy; taxes & port fees included; gratuities not included'),
      cl('price', '$172', 'All-Access Pass $172 for outside bookings (booked with Carnival directly or another agent)'),
      cl('offer', '4 theme parties', '4 theme parties, one ship — Meet & Greet / Kick-Off Party, All White Party, Grown & Sexy All Black Party, A Night in Red, Jersey Party; party dates and times set by Carnival, confirmed 90 days before the cruise'),
      cl('offer', 'Passion Island excursion', 'Passion Island excursion at no additional charge when booking through Sam Mac Entertainment — open bar, Mexican-style buffet lunch, beach amenities'),
      cl('dates', 'Sep 16-20, 2027 itinerary', 'Day 1 Thu Sep 16, 2027 Galveston, depart 4 PM; Day 2 Fri Sep 17 at sea; Day 3 Sat Sep 18 Cozumel, Passion Island excursion day; Day 4 Sun Sep 19 at sea; Day 5 Mon Sep 20 Galveston, arrive 8 AM'),
      cl('offer', 'Mrz Vybe performing live', 'Mrz Vybe performing live'),
      cl('offer', '28 years of Houston parties', '28 YEARS OF HOUSTON PARTIES — Sam Mac Entertainment founded 28 years ago'),
      cl('offer', '24-hour confirm', 'We call or text within 24 hours to confirm your cabin and roommate; final payment due May 22, 2027')
    ];
    var meta = {
      sourceUrl: SRC, observedAt: '2026-12-26', observedBy: 'Test',
      whatItSells: 'A 4-night Houston party cruise — private theme parties at sea for grown folks.',
      whoFor: 'Houston adults who want the party, not just the cabin.',
      headline: "Houston, we're taking the party to sea.",
      sellingPoints: ['4 theme parties, one ship', 'Passion Island excursion included at no additional charge', 'Mrz Vybe performing live'],
      facts: { dates: 'September 16-20, 2027', ship: 'Carnival Horizon', route: 'Galveston to Cozumel', fee: '$88 Entertainment & Event Fee', cabinsFrom: '$668 per person', liveAct: 'Mrz Vybe performing live', themeParties: '4 theme parties, one ship', excursion: 'Passion Island excursion at no additional charge', hosts: 'Hosted by Sam Mac Ford', years: '28 years of Houston parties' },
      forbidden: ['non-refundable']
    };
    var study = VE.buildStudy(biz.id, meta, studyClaims);
    check('study stores the verified numbers', ['1', '2', '3', '4', '5', '8', '16', '20', '24', '2027'].every(function (n) { return study.numbers.indexOf(n) !== -1; }), JSON.stringify(study.numbers));
    check('study stores the verified prices', [88, 172, 668].every(function (p) { return study.priceValues.indexOf(p) !== -1; }), JSON.stringify(study.priceValues));
    check('study refuses empty claims', throws(function () { VE.buildStudy(biz.id, meta, []); }));

    // --- Compliance ---
    check('compliance passes clean copy', VE.checkCopy(study, 'Cabins from $668 per person. September 16-20, 2027.').ok);
    check('compliance bans non-refundable', !VE.checkCopy(study, 'The fee is non-refundable.').ok);
    check('compliance bans Non-Refundable in any case', !VE.checkCopy(study, 'NON-REFUNDABLE fee.').ok);
    check('compliance bans nonrefundable without a hyphen', !VE.checkCopy(study, 'nonrefundable').ok);
    check('compliance bans Carnival.com prices', !VE.checkCopy(study, 'See Carnival.com for fares.').ok);
    check('compliance bans $88 holds a cabin', !VE.checkCopy(study, 'The $88 holds your cabin.').ok);
    check('compliance bans holds-a-cabin $88 in either order', !VE.checkCopy(study, 'Pay $88 to hold a cabin.').ok);
    check('compliance bans an invented price', !VE.checkCopy(study, 'Cabins from $499 per person.').ok);
    check('compliance bans an invented count', !VE.checkCopy(study, 'Join 127 people booked already.').ok);
    check('compliance bans an invented testimonial', !VE.checkCopy(study, '"Best cruise ever!" — Maria').ok);
    check('compliance bans first-person praise', !VE.checkCopy(study, 'I loved every minute of it.').ok);
    check('compliance bans the forbidden list', !VE.checkCopy(study, 'non-refundable').ok);

    // --- Program + field study ---
    var prog = VE.createProgram(biz.id, { name: 'Test Cruise — Velo program', inviteCode: 'test', referralCode: 'test', rung: 'internal', serviceChargeCents: 0 });
    check('createProgram stores a program with its referral code', prog && prog.id.indexOf('velo-') === 0 && prog.referralCode === 'test');
    var fs = VE.buildFieldStudy(biz.id, 'Houston / Galveston party-cruise sellers', [
      { name: 'Carnival Cruise Line (direct)', site: 'https://www.carnival.com', whatTheySell: 'Same sailings, cabin-only.', audience: 'General buyers.', offer: '4-night Galveston to Cozumel on Carnival Horizon.', angle: 'Ship and sailing choice.', channels: ['carnival.com'], cadence: 'Not directly observed.', sources: ['https://www.carnival.com'], notes: '' },
      { name: '3rd Coast Hip Hop Voyage', site: 'https://www.3rdcoastcruise.com/', whatTheySell: 'Hip-hop party cruise.', audience: 'Houston hip-hop crowd.', offer: 'Carnival Horizon, Aug 19-23, 2027.', angle: 'Running it back — 2026 sold out.', channels: ['Instagram'], cadence: 'Roughly monthly bursts.', sources: ['https://www.3rdcoastcruise.com/'], notes: '' }
    ], [{ id: 'gap-1', gap: 'Nobody sells the private parties.', evidence: 'carnival.com, 3rdcoastcruise.com — no private theme parties listed.' }], 'Lead with the private parties; never fight on cabin fare.');
    check('field study stores its competitors', fs.competitors.length === 2);
    check('field study refuses a competitor without sources', throws(function () {
      VE.buildFieldStudy(biz.id, 'x', [{ name: 'No Source Line', site: 'https://example.com', offer: 'o', angle: 'a', sources: [] }], [], '');
    }));

    // --- Generation ---
    var kit = VE.buildBrandKit(biz.id, {colors:[{name:'Navy',role:'Page background',source:'smecruise.com'},{name:'Gold',role:'Headline accent',source:'smecruise.com'},{name:'White',role:'Headline text',source:'smecruise.com'}],logo:{url:'https://smecruise.com/images/sme-logo.jpg',source:'smecruise.com'},voice:{tone:'Grown-folks Houston pride — direct, warm, host-led.',source:'smecruise.com'},places:[{name:'Houston',source:'smecruise.com'},{name:'Galveston',source:'smecruise.com'},{name:'Cozumel',source:'smecruise.com'},{name:'Passion Island',source:'smecruise.com'}],claims:['c1','c2','c3','c4','c5','c7','c10','c11','c12']});var gen = VE.generateAdSet(study.id, fs.id, prog.id, 'test-week');
    check('generation makes 4 variants', gen.variants.length === 4, String(gen.variants.length));
    check('generation covers facebook, instagram and website', ['facebook', 'instagram', 'website'].every(function (ch) { return gen.variants.some(function (v) { return v.channel === ch; }); }));
    check('every generated variant passes the compliance check', gen.variants.every(function (v) { return v.check.ok; }), JSON.stringify(gen.variants.map(function (v) { return v.check.violations; })));
    check('every generated variant carries full attribution', gen.variants.every(function (v) {
      return v.attribution && v.attribution.velo_program === prog.id && v.attribution.velo_ad === v.id && v.attribution.utm_source === 'velo' && v.attribution.link.indexOf('velo_program=') !== -1;
    }));
    check('attribution links point at the business URL', gen.variants.every(function (v) { return v.attribution.link.indexOf('https://smecruise.com/?') === 0; }));

    // --- Scheduler + queue ---
    var week = VE.buildWeek(gen.id, '2027-01-04');
    var stored = VE.load();
    check('scheduler makes 7 slots', week.length === 7, String(week.length)); check('scheduler stores Central wall times as UTC instants', week[0].scheduledAt === '2027-01-04T15:00:00.000Z' && week[4].scheduledAt === '2027-01-09T00:00:00.000Z', week[0].scheduledAt + ' / ' + week[4].scheduledAt);
    check('scheduler covers Mon-Sun, one per day', (function () {
      var days = week.map(function (s) { return new Date(s.scheduledAt).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); });
      return new Set(days).size === 7;
    })());
    check('scheduler never double-books a channel at one time', (function () {
      var seen = {};
      return week.every(function (s) { var k = s.channel + '|' + s.scheduledAt; if (seen[k]) return false; seen[k] = true; return true; });
    })());
    check('queue has 7 entries with channel, payload and scheduled time', stored.queue.length === 7 && stored.queue.every(function (q) { return q.channel && q.payload && q.scheduledAt; }), String(stored.queue.length));
    check('queue entries are held before approval', stored.queue.every(function (q) { return q.status === 'held' && q.approved === false; }));
    check('queue payloads carry the connector', stored.queue.every(function (q) { return q.connector === 'tiffany-connectors'; }));

    // --- Approval gate ---
    stored = VE.load();
    var storedSet = stored.adSets.filter(function (a) { return a.id === gen.id; })[0];
    storedSet.variants[0].check = { ok: false, violations: ['test'] };
    VE.save(stored);
    check('approval is refused while a variant fails the check', throws(function () { VE.approveAdSet(gen.id); }));
    stored = VE.load();
    storedSet = stored.adSets.filter(function (a) { return a.id === gen.id; })[0];
    storedSet.variants[0].check = { ok: true, violations: [] };
    VE.save(stored);
    var appr = VE.approveAdSet(gen.id);
    stored = VE.load();
    check('approval flips the set and its queue to ready', appr.status === 'approved' && stored.queue.filter(function (q) { return q.adSetId === gen.id; }).every(function (q) { return q.status === 'ready' && q.approved === true; }));

    // --- Tendwell sync ---
    var syncPayload = {
      source: 'tendwell', syncedAt: '2026-12-26T18:00:00-06:00',
      leads: [],
      signups: [{ tendwellId: 'tw-1', programId: prog.id, adId: 'fb-a', channel: 'facebook', email: 'a@example.invalid', createdAt: '2026-12-26T12:00:00-06:00' }],
      payments: [{ transactionId: 'txn-1', tendwellId: 'tw-2', programId: prog.id, adId: 'fb-a', channel: 'facebook', amountCents: 8800, status: 'succeeded', chargedAt: '2026-12-26T12:00:00-06:00' }]
    };
    var sync1 = VE.tendwellSync(biz.id, syncPayload);
    check('sync stores attributed records', sync1.signups === 1 && sync1.payments === 1, JSON.stringify(sync1));
    var sync2 = VE.tendwellSync(biz.id, syncPayload);
    check('sync dedupes by Tendwell id / transactionId, never merges', sync2.signups === 0 && sync2.payments === 0 && sync2.duplicates === 2, JSON.stringify(sync2));
    check('sync rejects a record with no attribution', throws(function () {
      VE.tendwellSync(biz.id, { source: 'tendwell', signups: [{ tendwellId: 'tw-9' }] });
    }));
    check('sync refuses an unnamed source', throws(function () {
      VE.tendwellSync(biz.id, { source: 'mystery', signups: [] });
    }));

    // --- Report + Group Office ---
    var rep = VE.report(biz.id);
    var fbRow = rep.perAd.filter(function (x) { return x.adId === 'fb-a'; })[0];
    check('scoreboard ranks by revenue first', rep.perAd[0].adId === 'fb-a' && rep.perAd[0].paidCents === 8800, JSON.stringify(rep.perAd));
    check('scoreboard counts the signup', fbRow && fbRow.signups === 1);
    check('pattern readout comes from top ads only', rep.pattern.summary.indexOf('fb-a') !== -1, rep.pattern.summary);
    var daily = VE.groupOfficeDaily(biz.id, '2026-12-26');
    check('daily feed carries ads run, per-channel, signups, best performer', daily.adsRun === 0 && daily.signupsAttributed === 1 && daily.bestPerformer && daily.bestPerformer.adId === 'fb-a' && daily.perChannel.facebook.signups === 1, JSON.stringify(daily));

    // --- Posts 20 rung cap (Step-25 finding V1: the ladder's 20/month, enforced in the scheduling path) ---
    var prog20 = VE.createProgram(biz.id, { name: 'Test Cruise — Posts 20 program', inviteCode: 'test20', referralCode: 'test20', rung: 'posts-20', serviceChargeCents: 49900 });
    var gen20 = VE.generateAdSet(study.id, fs.id, prog20.id, 'posts20-week');
    function p20Month(ym) {
      return VE.load().queue.filter(function (q) {
        return q.adSetId === gen20.id && new Date(q.scheduledAt).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }).indexOf(ym) === 0;
      }).length;
    }
    function seedP20(n, ym) {
      var stp = VE.load();
      for (var i = 0; i < n; i++) stp.queue.push({ id: 'q-p20-seed-' + ym + '-' + i, adSetId: gen20.id, businessId: biz.id, variantId: 'fb-a', channel: 'facebook', scheduledAt: ym + '-20T18:00:00.000Z', status: 'held', approved: false });
      VE.save(stp);
    }
    VE.buildWeek(gen20.id, '2027-03-01');
    check('posts-20: first week schedules 7 in March', p20Month('2027-03') === 7, String(p20Month('2027-03')));
    seedP20(6, '2027-03');
    check('posts-20: seeded March count stands at 13', p20Month('2027-03') === 13, String(p20Month('2027-03')));
    var week20 = VE.buildWeek(gen20.id, '2027-03-08');
    check('posts-20: the 20th post in a month is allowed — a week landing exactly on the cap schedules', week20.length === 7 && p20Month('2027-03') === 20, String(p20Month('2027-03')));
    var capErr = null;
    try { VE.buildWeek(gen20.id, '2027-03-15'); } catch (e) { capErr = e; }
    check('posts-20: the 21st post in the same month is refused', !!capErr);
    check('posts-20: the refusal names the cap and the count in plain words', !!capErr && capErr.message.indexOf('Posts 20') !== -1 && capErr.message.indexOf('20 scheduled posts') !== -1 && capErr.message.indexOf('already has 20 posts scheduled in March 2027') !== -1 && capErr.message.indexOf('Nothing was scheduled') !== -1, capErr && capErr.message);
    check('posts-20: a refused week schedules nothing — March still stands at 20', p20Month('2027-03') === 20, String(p20Month('2027-03')));
    var weekApr = VE.buildWeek(gen20.id, '2027-04-05');
    check('posts-20: scheduling into the next month is allowed', weekApr.length === 7 && p20Month('2027-04') === 7, String(p20Month('2027-04')));
    VE.buildWeek(gen.id, '2027-03-01'); VE.buildWeek(gen.id, '2027-03-08'); VE.buildWeek(gen.id, '2027-03-15'); VE.buildWeek(gen.id, '2027-03-22');
    check('posts-20: other rungs are unaffected — the internal-rung program schedules 28 in March with no cap', VE.load().queue.filter(function (q) { return q.adSetId === gen.id && new Date(q.scheduledAt).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }).indexOf('2027-03') === 0; }).length === 28);
    check('posts-20: the capped program count did not move while other rungs scheduled', p20Month('2027-03') === 20, String(p20Month('2027-03')));

    // --- Seed: the Cruise demo as committed ---
    var seedOk = false;
    var seed = null;
    try {
      var r=await fetch('./seed-cruise.json');
      seedOk=r.ok;
      if(r.ok)seed=await r.json();
      // seed parsed above
      // ok from fetch
    } catch (e) { seedOk = false; }
    check('seed file loads', seedOk);
    if (seed) {
      var seeded = VE.seedFromData(seed);
      check('seed verifies clean on load', seeded.problems.length === 0, JSON.stringify(seeded.problems));
      var sd = seeded.stored;
      check('seed field study has 9 competitors', sd.fieldStudies[0] && sd.fieldStudies[0].competitors.length === 9, String(sd.fieldStudies[0] && sd.fieldStudies[0].competitors.length));
      check('seed ad set has 4 variants across 3 channels', sd.adSets[0].variants.length === 4 && new Set(sd.adSets[0].variants.map(function (v) { return v.channel; })).size === 3);
      check('seed ad set is approved by Sam', sd.adSets[0].status === 'approved' && sd.adSets[0].approvedAt === '2026-12-27T20:04:00.000Z' && sd.adSets[0].approvedBy === 'Sam Mac Ford');
      check('seed queue has 7 entries, all held', sd.queue.length === 7 && sd.queue.every(function (q) { return q.status === 'held'; }), String(sd.queue.length));
      check('seed demo signup is attributed to fb-a / facebook', sd.tendwell.some(function (r) { return r.kind === 'signup' && r.adId === 'fb-a' && r.channel === 'facebook' && r.programId === 'velo-cruise-001'; }));
      check('seed demo payment is $88.00 succeeded', sd.tendwell.some(function (r) { return r.kind === 'payment' && r.amountCents === 8800 && r.status === 'succeeded'; }));
      check('seed scoreboard shows fb-a with 1 signup and $88.00', (function () {
        var r = VE.report('cruise');
        var row = r.perAd.filter(function (x) { return x.adId === 'fb-a'; })[0];
        return row && row.signups === 1 && row.paidCents === 8800;
      })());
      check('mature field study has 9 competitors with 5 pattern sources',sd.fieldStudies[0].competitors.filter(function(c){return c.angle.indexOf('PATTERN SOURCE')===0;}).length===5);check('3rd Coast is a calendar competitor only, not a pattern source',sd.fieldStudies[0].competitors.some(function(c){return c.name.indexOf('3rd Coast')===0&&c.notes.indexOf('not the pattern source')>-1;}));check('beat plan names the ONE Voyage pattern',sd.fieldStudies[0].beatPlan.indexOf('ONE Voyage')>-1);check('generated fb-a leads with the host and 28 years, no Cherie, Sam fee line',gen.variants[0].body.indexOf('Hosted by Sam Mac Ford')>-1&&gen.variants[0].body.indexOf('Cherie')===-1&&gen.variants[0].body.indexOf('28 years')>-1&&gen.variants[0].body.indexOf('Your $88 entertainment fee covers the private parties and events and starts your booking')>-1);check('generated variants carry claim ids, not text',gen.variants.every(function(v){return Array.isArray(v.claimsUsed);}));check('generated fb-a cites years, not the hosts claim',gen.variants[0].claimsUsed.indexOf('c11')>-1&&gen.variants[0].claimsUsed.indexOf('c12')===-1);check('generated variants use no hip-hop nightlife angle',gen.variants.every(function(v){return v.body.toLowerCase().indexOf('hip-hop')===-1;}));check('seed carries the Cruise Brand Kit',sd.brandKits&&sd.brandKits.length===1&&sd.brandKits[0].businessId==='cruise');check('seed fb-a uses Sam fee line and names no Cherie',sd.adSets[0].variants[0].body.indexOf('Your $88 entertainment fee covers the private parties and events and starts your booking')>-1&&sd.adSets[0].variants[0].body.indexOf('Cherie')===-1);check('Cruise Brand Kit carries the site logo, voice, places and sourced claims',sd.brandKits[0].logo.url==='https://smecruise.com/images/sme-logo.jpg'&&sd.brandKits[0].voice.tone.indexOf('Grown-folks')===0&&sd.brandKits[0].places.length===4&&sd.brandKits[0].claims.length===15);var biz2=VE.intake('No Kit Cruise','https://example.com/');var st2=VE.buildStudy(biz2.id,meta,studyClaims);var fs2=VE.buildFieldStudy(biz2.id,'Test field',[{name:'Test Rival',site:'https://example.com/rival',offer:'Test offer',angle:'Test angle',sources:['https://example.com']}],[],'');var pr2=VE.createProgram(biz2.id,{name:'No Kit — Velo program',inviteCode:'nokit',referralCode:'nokit',rung:'internal',serviceChargeCents:0});var noKitThrew=false;try{VE.generateAdSet(st2.id,fs2.id,pr2.id,'no-kit-set');}catch(e){noKitThrew=/Brand Kit/.test(e.message);}check('generation without a Brand Kit is refused',noKitThrew);check('generated set carries its Brand Kit id',gen.brandKitId===kit.id);check('working models are the adopted short list',VE.workingModels().length===6&&VE.workingModels()[0].model==='Veo 3.1'&&VE.workingModels()[0].tier==='final'&&VE.workingModels()[1].model==='Veo 3.1 Fast'&&VE.workingModels()[1].tier==='iteration'&&VE.workingModels()[5].model==='GPT Image');check('Kling 4.0 is scenes-only, never a real face',VE.workingModels().some(function(m){return m.model==='Kling 4.0'&&m.tier==='scenes-only'&&m.use.indexOf('never a real person')>-1;}));check('HeyGen gate is not tested and no avatar offers surface',VE.avatarGate().status==='not-tested'&&VE.avatarGate().offersSurfaced===false);check('channel plan runs Shorts organic from day one, Meta first paid, paid search only after Meta proves',VE.channelPlan().some(function(c){return c.channel==='youtube'&&c.status==='organic'&&c.phase==='day-one'&&c.paid===false;})&&VE.channelPlan().some(function(c){return c.channel==='facebook'&&c.status==='live-organic'&&c.paid===false;})&&VE.channelPlan().some(function(c){return c.channel==='google'&&c.phase==='after-meta-proven'&&c.paid===false;}));check('API approval work is prep-only for Meta, Google and TikTok, nothing filed',VE.apiApprovalPrep().length===3&&VE.apiApprovalPrep().every(function(a){return a.status==='prep-only'&&a.filed===false&&a.requirements.length>0;}));var yp=VE.queuePayload(gen.variants[0],'youtube',gen);check('YouTube Shorts payload carries the Shorts shape and the attribution link',yp.payload.channel==='youtube'&&yp.payload.format==='Shorts (vertical video)'&&yp.payload.href.indexOf('velo_program=')>-1);var br=VE.creativeBrief('fb-a');check('creative brief carries the Brand Kit voice and the AI label',br.brandKit&&br.brandKit.id===sd.brandKits[0].id&&br.aiLabel===true&&br.iteration&&br.iteration.model==='Veo 3.1 Fast');check('seed variants re-verify clean against the study', sd.adSets[0].variants.every(function (v) { return VE.checkCopy(sd.studies[0], v.headline + ' ' + v.body + ' ' + v.cta).ok; })); var rates=VE.modelRates();check('model rates list Veo 3.1 at 0.40 per second',rates.some(function(r){return r.model==='Veo 3.1'&&r.rateUsd===0.40&&r.verified;}));check('model rates list Kling 4.0 at 0.23 per second',rates.some(function(r){return r.model==='Kling 4.0'&&r.rateUsd===0.23&&r.verified;}));check('model rates do not guess Seedance (unverified, no rate)',rates.some(function(r){return r.model==='Seedance 2.5'&&r.rateUsd===null&&!r.verified;}));var planned=VE.plannedChannels();check('planned channels list TikTok, YouTube, Google, email, postcards',planned.length===5&&planned.every(function(p){return p.status==='planned';})&&planned.map(function(p){return p.channel;}).join(',')==='tiktok,youtube,google,email,postcards');check('planned channels are not launch channels',planned.every(function(p){return VE.channels().indexOf(p.channel)===-1;}));var brief=VE.creativeBrief('fb-a');check('creative brief is shootable: 3 shots, Veo 3.1, 6.00 for 15s',brief.ok&&brief.check.ok&&brief.shots.length===3&&brief.model==='Veo 3.1'&&brief.estCostUsd===6&&brief.durationSec===15);check('creative brief voiceover uses only checked copy',brief.voiceover.join(' ').indexOf('non-refundable')===-1);var briefW=VE.creativeBrief('web-a');check('website brief is one image shot on Nano Banana',briefW.ok&&briefW.shots.length===1&&briefW.model==='Nano Banana'&&briefW.estCostUsd===0.04);check('creative brief throws for an unknown variant',throws(function(){VE.creativeBrief('no-such-variant');}));var rules=VE.autopilotRules();check('autopilot rules require Sam approval, pause after 7 days, remake top 2',rules.requireApproval===true&&rules.pauseAfterDays===7&&rules.remakeTop===2);var auto0=VE.autopilotCheck('cruise');check('autopilot on the demo recommends keep for every ad (nothing posted)',auto0.actions.length===4&&auto0.actions.every(function(a){return a.action==='keep';}));var sim=VE.load();sim.queue.forEach(function(q){if(q.variantId==='fb-a'&&q.channel==='facebook'){q.status='posted';q.scheduledAt='2026-12-20T18:00:00.000Z';}if(q.variantId==='fb-b'){q.status='posted';q.scheduledAt='2026-12-18T18:00:00.000Z';}});VE.save(sim);var auto1=VE.autopilotCheck('cruise');check('autopilot remakes the top ad (fb-a) and pauses the stale one (fb-b)',auto1.actions.some(function(a){return a.adId==='fb-a'&&a.action==='remake';})&&auto1.actions.some(function(a){return a.adId==='fb-b'&&a.action==='pause';}));var ladder=VE.pricingLadder();check('pricing ladder has four rungs in order: commission, posts-20, campaigns, premium',ladder.length===4&&ladder.map(function(r){return r.id;}).join(',')==='commission,posts-20,campaigns,premium'&&ladder.map(function(r){return r.position;}).join(',')==='1,2,3,4');check('commission rung terms unchanged: $0 upfront, creator 30%, Velo 10%, 6-month window (12 annual)',ladder[0].priceCents===0&&ladder[0].upfrontCents===0&&ladder[0].creatorSharePct===30&&ladder[0].veloSharePct===10&&ladder[0].windowMonths===6&&ladder[0].windowMonthsAnnual===12);check('posts-20 rung: $499/month, 20 managed posts, one business, between commission and campaigns',ladder[1].priceCents===49900&&ladder[1].unit==='month'&&ladder[1].postsPerMonth===20&&ladder[1].businesses===1&&ladder[1].note.indexOf('scheduled and posted by Velo Creator')>-1&&ladder[1].note.indexOf('results are tracked like every other program')>-1);check('campaigns rung terms unchanged: $1,999/month + $175/video, creator nets $150, 3-month minimum',ladder[2].priceCents===199900&&ladder[2].perVideoCents===17500&&ladder[2].creatorPerVideoCents===15000&&ladder[2].minMonths===3);check('premium rung terms unchanged: $7,500/month, 6-month minimum, 15% handling',ladder[3].priceCents===750000&&ladder[3].minMonths===6&&ladder[3].handlingPct===15);var sfBase=VE.spanishFirstBaseline();check('spanish-first baseline: Spanish is the original, never a translation after the fact',sfBase.rule.indexOf('never translated from the English')>-1&&sfBase.checklist.length>=5&&sfBase.checklist[0].indexOf('written Spanish-first')>-1);check('spanish-first checklist carries native review, objection points in Spanish, and the same compliance gate',sfBase.checklist.some(function(i){return i.indexOf('native-Spanish human reviews')>-1;})&&sfBase.checklist.some(function(i){return i.indexOf('objection-handling points in Spanish')>-1;})&&sfBase.checklist.some(function(i){return i.indexOf('VE.checkCopy')>-1;}));var hb=VE.humanBackupPartner();check('human backup is a partner standing, not a build — no staffing machinery',hb.standing==='partner-option'&&hb.built===false&&hb.note.indexOf('no staffing machinery')>-1);check('seeded set starts unmarked and its creative brief carries no Spanish-first standing',!sd.adSets[0].spanishFirst&&VE.creativeBrief('fb-a').spanishFirst===false&&VE.creativeBrief('fb-a').spanishFirstChecklist===null);var queueBefore=VE.load().queue.map(function(q){return q.id+':'+q.status;}).join('|');var marked=VE.markSpanishFirst(sd.adSets[0].id);check('markSpanishFirst flags the brief and attaches the baseline checklist',marked.spanishFirst===true&&marked.spanishFirstBaseline&&marked.spanishFirstBaseline.id==='spanish-first-baseline'&&marked.spanishFirstBaseline.checklist.length===sfBase.checklist.length);check('marking Spanish-first changes no queue entry — a held queue stays exactly as it stood',VE.load().queue.map(function(q){return q.id+':'+q.status;}).join('|')===queueBefore);check('creative brief of a marked set carries the Spanish-first standing and checklist',VE.creativeBrief('fb-a').spanishFirst===true&&VE.creativeBrief('fb-a').spanishFirstChecklist.length===sfBase.checklist.length);check('markSpanishFirst refuses an unknown ad set',throws(function(){VE.markSpanishFirst('no-such-set');}));var sfGen=VE.generateAdSet(sd.studies[0].id,sd.fieldStudies[0].id,sd.programs[0].id,'spanish-first-week',{spanishFirst:true});check('generation can birth a brief Spanish-first, baseline attached',sfGen.spanishFirst===true&&sfGen.spanishFirstBaseline&&sfGen.spanishFirstBaseline.id==='spanish-first-baseline');var plainGen=VE.generateAdSet(sd.studies[0].id,sd.fieldStudies[0].id,sd.programs[0].id,'plain-week');check('generation without the option stays unmarked, no baseline attached',plainGen.spanishFirst===false&&plainGen.spanishFirstBaseline===null);
    }
  } catch (e) {
    check('suite completed without an unexpected throw', false, e.message);
  } finally {
    restore();
  }

  var lines = results.slice();
  lines.push('');
  lines.push(passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total.');
  lines.push(failed === 0 ? 'SUITE GREEN' : 'SUITE RED');
  var out = document.getElementById('out');
  out.textContent = lines.join('\n');
  out.className = failed === 0 ? 'pass' : 'fail';
})();

