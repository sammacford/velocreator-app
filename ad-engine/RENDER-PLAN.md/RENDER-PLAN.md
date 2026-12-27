# Render plan — the adopted plan (Sam's ruling, Dec 26, 2026)

Sam: "Let's go with everything Gemini said and everything Chad said."
Where Gemini and Chad conflicted, Tiffany ruled (Sam has the rulings).
This file records the adopted plan as it now stands in the engine
(`ad-engine.js`). The comparison it came from is `RENDER-COMPARISON.md`
(Render AI, tryrender.ai — researched Dec 26, 2026).

## 1. Order — Brand Kit FIRST, then model rental

Gemini's flip stands. No creative generation runs before the Brand Kit
exists for the business. The kit is the input every generation must pass
through: client colors, logo, voice, real places, sourced claims from the
offer study.

Engine: `VE.buildBrandKit(businessId, kit)` and
`VE.brandKitFor(businessId)` (first kit for the business, or null).
`VE.generateAdSet` refuses without one — it throws "No Brand Kit — build
the Brand Kit first…" — and stamps `set.brandKitId`. `VE.creativeBrief`
resolves the kit the same way, by the study's business
(`VE.brandKitFor(st.businessId)`).

The Cruise kit (`bk-cruise-001`, business `cruise`): colors Navy (page
background), Gold (headline accent), White (headline text), each sourced
from the smecruise.com home page, observed Dec 26, 2026; logo
`https://smecruise.com/images/sme-logo.jpg`; voice "Grown-folks Houston
pride — direct, warm, host-led."; places Houston, Galveston, Cozumel,
Passion Island; claims c1–c15 from offer study `st-cruise`. Hex values are
to be pulled from the smecruise.com stylesheet (see the kit's `hexNote`).

## 2. Working models — the short list, not the 17-model shelf

Gemini's short list, which is also Chad's core four, plus GPT Image:

- **Veo 3.1 (Google)** — talking ads, the workhorse. Full Veo 3.1 for
  finals — $0.40/sec.
- **Veo 3.1 Fast** — iteration takes — $0.12/sec.
- **Kling 4.0 (Kuaishou)** — motion and B-roll scenes ONLY. Never a real
  person's face or likeness — $0.23/sec.
- **HeyGen** — real presenters. Avatar 6 Pro $6.00/min at 1080p,
  $8.70/min at 2K; Avatar V $7.20/min.
- **Nano Banana (Google)** — stills / likeness — $0.039/image.
- **GPT Image 2.6 (OpenAI)** — text-heavy graphics — $30/1M output tokens.

No 17-model shelf. Another model joins only when a specific client need
names it. Sam's ruling on quality (Dec 26, 2026): "I want the absolute
BEST." Production planning centers the top tier — HeyGen Avatar 6 Pro as
the flagship candidate, Avatar V as the other top candidate; Gemini's
quality ranking arbitrates between them. Cost is not the deciding factor.

Engine: `VE.workingModels` (6 entries: model, use, tier, verified) and
`VE.modelRates` (9 entries with route, unit, rateUsd, renderCredits,
verified — Veo 3.1, Veo 3.1 Fast, Kling 4.0, Seedance 2.5 [rate not
verified], Omni Flash 1.2, Nano Banana, GPT Image 2.6, HeyGen Avatar 6
Pro, Muse Video 2 [rate not verified]). Nothing is rented yet: no credits
bought, no API keys, no model called. The rates table is the price list
model rental will bill against when Sam approves spend per business.

## 3. HeyGen gate — HARD

Avatar quality gets tested on real Black presenters (skin tones, hair,
real lighting) before Velo promises avatar presenters to any client. Do
not surface avatar offers to clients before the gate passes.

Engine: `VE.avatarGate` — `{status: 'not-tested', offersSurfaced: false}`.
The gate is still closed. Testing it is a named step before any avatar
offer, not something to assume.

## 4. Workflow — every take becomes an ad in one click, plus chat editing

Both plans wanted this. A generation step that takes a creative brief,
calls the vendor API, and stores the take with its cost; every take
becomes an ad in one click; and the business owner can change an ad by
asking in plain language ("make the headline about the parties, not the
ship") — Velo redoes that variant and re-runs the compliance check.

Status: the engine pieces exist (`VE.creativeBrief` builds the shootable
brief; `VE.checkCopy` re-checks). The one-click take-to-ad step, the
vendor calls, and the chat-editing UI are not built yet — they are the
next build after the organic test month, not part of this pass.

## 5. Channels — Shorts free from day one; paid only after Meta is proven

Gemini's phasing. The same vertical video runs FREE on YouTube Shorts
from day one (organic repurpose + retargeting layer). Paid YouTube and
Google Search come only after Meta creative is proven. Meta is the first
paid channel.

Engine: `VE.channelPlan` — Facebook Page, Instagram and the website promo
slot are `live-organic` for the test month; YouTube is `organic` (day-one
Shorts); TikTok, Google, email and postcards are `planned`.
`VE.plannedChannels` is the literal list `[tiktok, youtube, google, email,
postcards]`, all `status: 'planned'` — registered in the data model, not
connected. Paid channels stay planned, not activated, until Sam judges
the organic month's reaction successful.

## 6. What stands unchanged

- **Field study first.** Nobody builds until the top sellers in the field
  have been studied (`VE.buildFieldStudy`).
- **`VE.checkCopy` truth enforcement.** Every variant is checked before
  it can be approved; the generator throws if its own copy fails.
- **Autopilot as recommendations only — permanent posture.** Render's
  daily loop, in Velo's terms: the top ad by revenue gets remade (2 new
  versions); a posted ad with no signups and no leads after 7 days is
  recommended for pause; everything else keeps running. Nothing pauses,
  remakes, or posts on its own — Sam approves. Engine:
  `VE.autopilotRules` (`checkEveryDays: 1, pauseAfterDays: 7, pauseWhen:
  {signups: 0, leads: 0}, remakeTop: 2, requireApproval: true`) and
  `VE.autopilotCheck(businessId)`.
- **Tendwell is the book of record.** Every lead and signup lands in
  Tendwell with attribution; Velo reads outcomes back to score each ad.
- **The model-rates table and the creative briefs** (sections 2 and 4).

## 7. Compliance floor — binds the build regardless

From Claude's review; these hold even where they cut against speed:

- Platform AI-content labels ON by default for any AI-generated ad.
- Human approval before anything publishes (already the rule — the
  approval gate, Sam's gate on the first ad set).
- NO AI actor ever presented as a customer or expert — presenters only,
  labeled as AI.
- Paid-tier API keys only (free tiers train on content).
- API-approval work is PREP ONLY for now: a requirements checklist for
  the Meta Marketing API, Google Ads API and TikTok — nothing filed under
  Sam's accounts until he says go. Engine: `VE.apiApprovalPrep` (all
  `prep-only`, `filed: false`).

Engine: `VE.complianceFloor`. Every brief carries `aiLabel: true`.

## 8. Launch order — organic first

The Cruise ads run ORGANIC ONLY for about a month starting Monday
Jan 4, 2027. NO paid ads anywhere until Sam judges the month's reaction
successful. CRUISE ONLY: no other business gets Velo ads until this test
proves the system. Sam's gate stands: the revised ad set goes to Sam
(through Tiffany) before the first post; the queue stays held until he
approves.

## 9. Built now vs. still plan-only

Built in the engine (covered by the suite, 91 checks): the Brand Kit
module and its gate; the working-models list; the model-rates table;
creative briefs (video → Veo 3.1, 3 shots, estimated cost = rate × 15
seconds; website → Nano Banana, 1 shot; iteration = Veo 3.1 Fast;
`aiLabel: true`); Autopilot rules and check (recommendations only);
planned channels; the channel plan; API-approval prep; the compliance
floor; the HeyGen gate record.

Still plan-only: renting any model (no credits, no keys, no vendor
calls); the one-click take-to-ad step; chat editing; surfacing the brief
and the Autopilot check in the module UI (the suite covers them; the UI
does not yet show them); paid channel connections (Tiffany's connector
pass); the HeyGen real-presenter test itself.

## Sources

- Render homepage, AI Models page, FAQs — tryrender.ai,
  tryrender.ai/ai-models (Dec 26, 2026).
- Google Gemini API pricing — aistudio.google.com (Nano Banana, Omni
  Flash 1.2, Lyria).
- Google Cloud Model Garden / Vertex AI pricing (Veo 3.1, Imagen 4,
  Nano Banana 3).
- Kling API pricing — kling.ai/dev/pricing.
- OpenAI API pricing — developers.openai.com (GPT Image 2.6).
- HeyGen API prices — Tiffany's research, checked Dec 2026 (Avatar 6 Pro
  $6.00/min at 1080p; Avatar V $7.20/min).
- Seedance's direct price was not verified from the vendor's own page;
  Muse Video 2 has no public API price found in this pass.
