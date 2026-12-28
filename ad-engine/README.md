# Velo Ad Engine

The missing half of Velo Creator. A business puts its website into Velo; Velo studies the site, creates the ads, and schedules and posts them — to the business's website, its Instagram, and its Facebook Page — then studies which ads work and reports results.

## Flow (Sam's order)

1. **Intake** — the business enters its website URL. Velo fetches the site's pages and extracts the real offer (`VE.intake`, `VE.fetchSite`, `VE.extractClaims`). The browser usually cannot fetch another site directly (CORS), so the fetch is attempted honestly and falls back to pasted page text; nothing is invented to fill the gap. The live fetch runs server-side in Tiffany's connector later.
2. **Field study** — Velo studies the competition first: the top sellers in the field, what they advertise, which offers and angles they run, where they post, and how often (`VE.buildFieldStudy`). Nobody builds until we have seen the top five. Every field claim is sourced from something visible; a competitor without sources is refused.
3. **Offer study** — a stored study of the business: what it sells, who it is for, the strongest selling points, and the exact claims verified from the site (`VE.buildStudy`). Nothing invented — no claim that is not on the site or in the program's verified facts.
4. **Create** — ad sets built to BEAT the field, from the offer study and the field study's gaps (`VE.generateAdSet`). Copy variants plus creative direction, sized for Facebook Page, Instagram, and a promo slot on the business's own website. Every variant is checked before it can be approved.
5. **Schedule** — a one-week posting calendar, one post a day (`VE.buildWeek`).
6. **Queue** — per-channel posting payloads, held until Sam approves the ad set (`VE.approveAdSet`, `VE.queuePayload`). Nothing posts publicly on its own; the queue fires through Tiffany's connectors (`connector: "tiffany-connectors"`).
7. **Report** — results per ad, scored from Tendwell records (`VE.report`, `VE.scoreAds`, `VE.patternReadout`), and a daily report for Velo's Group Office page (`VE.groupOfficeDaily`).

## Files

| File | What it is |
| --- | --- |
| `ad-engine.js` | The engine. Store, intake, field study, offer study, compliance check, attribution, generation, approval gate, schedule, queue, Tendwell sync/scoring, report, Group Office daily feed, seed loading. No dependencies; `window.VE`. |
| `seed-cruise.json` | The seeded Cruise demo: business, program, field study (9 competitors), offer study (15 claims), ad set (4 variants), 7 schedule slots, 7 held queue entries, 2 demo Tendwell records. |
| `index.html` + `ui.js` | The module page and its rendering/wiring. Tabs: Intake, Field study, Offer study, Ad sets, Schedule, Queue, Results, Group Office. |
| `nav.js` | Injects an "Ad Engine" link into the Velo app header nav (clones the app's own `.nav-link`, watches for the React-rendered nav). Loaded from the app shell. |
| `tests.html` + `tests.js` | In-browser test suite. See below. |

## Data model

Store key: `velo-ad-engine-v1` (localStorage). Collections: `businesses`, `programs`, `fieldStudies`, `studies`, `adSets`, `schedule`, `queue`, `tendwell`, `results`.

- **Program** (`VE.createProgram`): id (e.g. `velo-cruise-001`), `inviteCode`/`referralCode`, rung (`internal` for group businesses, $0 service charge), and `touchpoints`: calls route to the business's **Samo** profile, messages route to its **AnswerGate** queue.
- **Field study**: competitors (`name`, `site`, `whatTheySell`, `audience`, `offer`, `angle`, `channels`, `cadence`, `sources`, `notes`), `gaps` with evidence, `beatPlan`.
- **Offer study**: `whatItSells`, `whoFor`, `headline`, `sellingPoints`, `facts`, `claims` (each `text`/`source`/`observedAt`/`volatile`), `forbidden`, `numbers`, `priceValues`.
- **Ad set**: variants (`id`, `channel`, `kind`, `headline`, `body`, `cta`, `creative`, `claimsUsed`, `beatsField`, `attribution`, `check`). Status `draft` until Sam approves; approval flips queued posts from `held` to `ready`.
- **Queue entry**: `scheduleId`, `businessId`, `adSetId`, `variantId`, `channel`, `payload`, `scheduledAt`, `status`, `connector`.
- **Tendwell record**: `kind` (`lead`/`signup`/`payment`), `tendwellId`/`transactionId`, `programId`, `adId`, `channel`, `source`, `syncedAt`; payments carry `amountCents` and Stripe `status`.

## Pricing ladder (`VE.pricingLadder`)

The engine's copy of the settled ladder — the same four rungs the app carries on its Home page; the two must never disagree.

1. **Commission** — $0 upfront. Creators earn 30% of verified collected revenue, Velo Creator earns 10%, up to 6 months per customer (12 on annual plans). A Friend Anytime's existing creator terms are grandfathered exactly as they stand.
2. **Posts 20** — $499/month: 20 managed posts a month for one business. Content is scheduled and posted by Velo Creator's system (this engine), and results are tracked like every other program. Added Dec 27, 2026 on Sam's approval of the competitor-study recommendations; it sits below Campaigns and above Commission. No creator is engaged at this rung — the creator-use hold stands regardless: programs stand up at $0 and no creator recruitment or invites happen until a business makes money.
3. **Campaigns** — $1,999/month + $175 per approved video (the creator nets $150), 3-month minimum; caps: 1 active brief per week, 1 revision round per video.
4. **Premium** — $7,500/month, 6-month minimum, monthly prepay; creator fees at cost + 15% handling, with the creator budget funded upfront.

## Spanish-first baseline (Eureka take, Dec 27, 2026)

From the Eureka Virtual Services study: bilingual EN/ES is a **baseline, never a feature tier** — and the Spanish is native, not translated. A brief (ad set) can be marked Spanish-first, at generation (`VE.generateAdSet(..., { spanishFirst: true })`) or after the fact (`VE.markSpanishFirst`):

- The Spanish creative is the **original** — written Spanish-first for native speakers, never translated from the English after the fact.
- `VE.spanishFirstBaseline()` returns the standing checklist, and it **attaches to the brief itself** (`spanishFirstBaseline`), so it travels with the work: same offer and same verified claims in Spanish, the same `VE.checkCopy` gate, the offer's objection-handling points in Spanish, a native-Spanish human review before approval, and the same consent/approval discipline in Spanish as in English. (Eureka's own pages are silent on TCPA/DNC; Velo's baseline is not.)
- `VE.creativeBrief` surfaces the standing: a variant whose set is marked carries `spanishFirst: true` and the checklist.
- Marking changes **no status, no schedule, and no queue entry** — a held queue stays held (the suite pins this).

**Human backup is a partner standing, not a build** (`VE.humanBackupPartner`): native-Spanish human review and hard-conversation handoff are served by a partner of the Eureka class (dedicated bilingual VA / answering service) under a separate agreement. The engine holds **no staffing machinery** — no recruiting, scheduling, or managing of human assistants.

## Hard rules (enforced in code by `VE.checkCopy`)

A variant that fails the check cannot be approved, and the generator throws if its own copy fails. The rules:

- Never the words "non-refundable" / "nonrefundable" (any case).
- Never claim the $88 Entertainment & Event Fee holds a cabin (either word order).
- Never Carnival.com prices — our prices only: every `$` amount must be in the study's `priceValues`.
- No invented counts: every bare number must be in the study's `numbers`. Volatile claims (e.g. a booking count that changes daily) are excluded from the allowed lists, so they can never appear in ads.
- No invented testimonials, quoted praise, or first-person praise.
- Nothing from the study's `forbidden` list.

Times in generated copy are written "4 PM" / "8 AM" (never "4:00 PM") so no stray `00` digit group trips the number check.

## Attribution (Tendwell is the book of record)

Every ad link carries: `?ref=<program referralCode>&utm_source=velo&utm_medium=<channel>&utm_campaign=<campaign>&utm_content=<variantId>&velo_program=<programId>&velo_ad=<variantId>&velo_channel=<channel>` — business, campaign, ad, channel, and Velo program id, so nothing arrives anonymous.

The results loop runs on real records: `VE.tendwellSync(businessId, payload)` takes a sync payload `{source: 'tendwell' | 'demo-seed', leads: [], signups: [], payments: []}`. The handshake follows the app's own engine (extracted from Tendwell's creator module): attribution locks at the first paid subscription and does not move; charges dedupe on `transactionId`, never merged; every result record names its source; ads rank by revenue first, then signups, then leads; the pattern readout reads only the top winners and invents nothing. Until Tiffany connects the live Tendwell API, records arrive as sync payloads with their source named — the same rule the app already uses for trends and post results. The live wires to Tendwell's API and the channels are Tiffany's verification pass.

## The seeded Cruise demo

Open `ad-engine/` in the app (or the "Ad Engine" link in the app header). The store loads empty; use **Reset to the seeded Cruise demo** on the Intake tab (or open the page fresh — `ui.js` does not auto-seed; the reset button loads `seed-cruise.json` through `VE.loadSeed`). The demo covers the full flow:

- **Business:** The Houston Party Cruise, https://smecruise.com/ — $88 Entertainment & Event Fee, Sep 16–20, 2027, Carnival Horizon, Galveston–Cozumel. Cabins from $668 per person.
- **Field study:** Carnival (direct), 3rd Coast Hip Hop Voyage, Royal Caribbean, Tom Joyner Fantastic Voyage, MSC Cruises — with live offers, angles, channels, and cadence, each with its sources. The beat plan: lead with the private parties (the field's blind spot), price only with our prices, post a steady 7-post week while 3rd Coast posts in monthly bursts.
- **Offer study:** 15 claims verified from smecruise.com (read live Dec 26, 2026). The booking-count claim is marked volatile and never used in ads.
- **Ad set `cruise-launch-week`:** 4 variants (fb-a announcement, fb-b itinerary, ig-a caption, web-a promo slot), all check-passed, starting **draft / unapproved**.
- **Schedule:** Mon Jan 4, 2027 – Sun Jan 10, 2027 (America/Chicago): Mon Jan 4 9:00 AM website, Tue Jan 5 6:00 PM Facebook (fb-a), Wed Jan 6 6:00 PM Instagram (ig-a), Thu Jan 7 6:00 PM Facebook (fb-b), Fri Jan 8 6:00 PM Instagram (ig-a), Sat Jan 9 11:00 AM Facebook (fb-a), Sun Jan 10 11:00 AM Instagram (ig-a). Queue entries are **held** until Sam approves the ad set (Approve button on the Ad sets tab).
- **Results:** one DEMO signup (`demo-signup-001`, attributed to fb-a / facebook / `velo-cruise-001`) and one DEMO $88.00 succeeded Stripe payment (`demo-pay-001`, txn `demo-txn-001`). Both are labelled DEMO everywhere and are examples, not real signups. The scoreboard shows fb-a with 1 signup and $88.00 revenue; everything else is zero — nothing has posted.

**Correction on the record:** an earlier research note flagged a "mismatch" because Sep 16–20, 2027 and $88 were not found on 3rd Coast's site. That is not a mismatch — those figures belong to smecruise.com (client #1), not to 3rd Coast; they were verified from smecruise.com. 3rd Coast's own sailing is Aug 19–23, 2027, and its site publishes no cabin prices.

## Tests

Open `ad-engine/tests.html` in a browser. The suite runs against the real engine API and covers intake, claim extraction, the study, every compliance rule (including negative tests), generation (only verified claims/prices, full attribution), the scheduler (7 slots, one per day, no double-booking), the queue (approval gate, payloads, connector), Tendwell sync (dedupe, attribution required, unnamed source refused), scoring/report/Group Office, and the seed as committed (9 competitors, 4 variants across 3 channels, 7 held queue entries, demo signup + $88 payment, clean re-verification). The suite saves the current store, resets, runs, and restores the store at the end, so the seeded demo is untouched. It prints `N passed, M failed` and `SUITE GREEN` / `SUITE RED`.

## Known limitations (honest, not hidden)

- **Claim extraction is narrow by design.** `VE.extractClaims` finds prices, dates, ships, and places from page text. Other verified claims (party counts, live acts, years in business) are added as hand-checked claims with their source, as the seed does. A study built from extraction alone can fail generation if its facts use numbers no claim carries — the generator reports the failing check plainly instead of inventing.
- **The engine's functions keep their own store.** They load/save localStorage themselves and take no store argument; `VE.save` returns nothing. The UI and tests reload with `VE.load()` after a change.
- **`VE.buildWeek` times** are computed in UTC from the Monday in `America/Chicago` (Central standard time, UTC-6), so they do not depend on the viewer's timezone. The anchor is standard time; a week spanning a daylight-saving change would need a DST-aware anchor (follow-up).
- **The UI works on the first business in the store.** Intake adds a business; the seeded demo is the first business after a reset.
- **Live wires are Tiffany's.** Posting, the Tendwell API, and the channel connections are not live in this build — the queue, payloads, attribution tags, and sync payloads are ready for them.

## Deployment notes

- The app shell is a Vite SPA (`index.html` loads `/assets/index-*.js`). The Ad Engine is a self-contained folder, `ad-engine/`, plain JS, no dependencies, wired in with one script tag in the shell: `<script src="/ad-engine/nav.js" defer></script>`.
- The repo holds only the production build (no source, no test suite of its own); this module is the exception, with its own tests above.
- The custom domain `velocreator.sammacmall.com` returned a Chrome certificate/privacy error in this browser on Dec 26, 2026, while plain `http://` loaded fine. That is a pre-existing deployment observation, not part of this build.


## Render comparison (Sam's question, Dec 26, 2026)

See `RENDER-COMPARISON.md`: what Render AI (tryrender.ai) has better than Velo, and how to bring it over. In short: Render is ahead on ad creation (28-model playground), Autopilot paid ads, social inbox, cold email, postcards, websites, and Brand Kit + chat editing. Velo is ahead on Tendwell as the book of record, the field study first, truth enforcement by code, Samo/AnswerGate touchpoints, and $0 internal service charge. Render's pricing found on its own pages: $199/$299/$399 per month (Starter/Pro/Ultimate), 15,000/25,000/40,000 credits; no ad-spend fee was found - ad spend is billed directly by the platforms.

Built into the engine because of the comparison (`VE.modelRates`, `VE.plannedChannels`, `VE.autopilotRules`, `VE.autopilotCheck`, `VE.creativeBrief`): rent-directly model rates (Veo 3.1, Kling 4.0, Omni Flash 1.2, Nano Banana, GPT Image 2.6, HeyGen Avatar 6 Pro, Muse Video 2 unverified), planned channels (TikTok, YouTube, Google, email, postcards - not connected yet), Autopilot rules that only recommend (nothing pauses, remakes, or posts on its own; Sam approves), and shootable creative briefs built only from compliance-checked ad copy. The in-browser suite covers these with 12 checks (91 checks total). The brief and the Autopilot check are not yet surfaced in the module UI - that is a follow-up.
The adopted plan: see `RENDER-PLAN.md`.
