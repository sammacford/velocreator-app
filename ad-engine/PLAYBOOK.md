# Velo Plug-and-Play Playbook

**Why this exists:** connecting a finished website to the whole machine must never again take two or three days of improvisation. When the next website is done, Tiffany connects everything and it runs on its own. Sam may start the next website on Tuesday Dec 29, 2026 — by then this is plug-and-play.

**Derived from:** the Cruise's real connection inventory. Every wire the Cruise actually needed becomes a template step below. Cruise inventory: smecruise.com · Velo program `velo-cruise-001` · 9-competitor field study · Brand Kit `bk-cruise-001` · offer study `cruise-study-001` · 4-variant ad set (fb-a, fb-b, ig-a, web-a) · Dec 28, 2026–Jan 3, 2027 week · 7 held queue entries · Tendwell demo signup + $88 demo payment · Samo (calls) + AnswerGate (messages) touchpoints · Group Office daily report.

**The machine lives at:** repo `sammacford/velocreator-app`, module `ad-engine/` (`ad-engine.js`, `seed-cruise.json`, `ui.js`, `tests.html`).

**How to run it:** one working pass, in order, top to bottom. Check an item off only on its proof — not on a promise. If an item fails, fix it before moving on; do not skip ahead. Stop at item 7 (Sam's gate). Nothing posts before it.

## 1. The diagram

```mermaid
flowchart TD
    A[Website intake] --> B[Field study — top 5, sourced]
    B --> C[Brand Kit — colors, logo, voice, places, claims]
    C --> D[Offer study — verified claims only]
    D --> E[Ad engine — ad set built]
    E --> F{checkCopy passes?}
    F -->|No| E
    F -->|Yes| G[Sam approves first ad set — GATE]
    G --> H[Schedule — 7-post week]
    H --> I[Queue — held until approval]
    I --> J[Posting channels — Facebook Page, Instagram, website promo, YouTube Shorts]
    J --> K[Tendwell — book of record]
    K --> L[Results — per-ad scoreboard]
    L --> M[Group Office daily report]
    J --> N[Calls — Samo profile]
    J --> O[Messages — AnswerGate queue]
```

In one line: website intake → field study → Brand Kit → offer study → ad engine → schedule → queue → posting channels → Tendwell book of record → results → Group Office report. Touchpoint branches: calls → Samo, messages → AnswerGate.

## 2. The checklist — 20 items, in run order

| # | What it is | Who | Proof that closes it |
|---|---|---|---|
| 1 | Domain + DNS + HTTPS verified live | Tiffany wires + verifies | The live URL loads over HTTPS with a valid certificate and no browser warning. |
| 2 | Velo program created (rung, $0 internal for group businesses) | Chad builds | Program record exists with its id, rung `internal`, service charge $0. |
| 3 | Field study done and sourced | Chad builds | Field study holds the top five competitors, each with offer, angle, channels, cadence, and sources. Nothing unsourced. |
| 4 | Brand Kit assembled | Chad builds | Brand Kit holds client colors (each with its source), logo, voice, real places, and sourced claims from the offer study. Generation refuses a business with no kit — that refusal is the proof the gate works. |
| 5 | Offer study claims verified | Chad builds | Every claim carries its source URL and observed date. Nothing invented; volatile numbers (booking counts) stay out of ad copy. |
| 6 | Ad set built and checkCopy-passed | Chad builds | Every variant passes `VE.checkCopy` — no banned words, our prices only, every number verified. Suite green. |
| 7 | **Sam approves the first ad set — GATE** | **Sam** | Sam's approval is recorded. The queue stays held until then. Nothing posts before this item. No exceptions. |
| 8 | Tendwell business record + attribution tags on every link | Chad builds, Tiffany wires + verifies | Every ad link carries `ref` + UTM (`utm_source=velo`, `utm_medium`, `utm_campaign`, `utm_content`) + `velo_program` + `velo_ad` + `velo_channel`. An inspected link shows all of them. |
| 9 | Tendwell handshake test — traced demo signup | Tiffany verifies | A demo signup lands in Tendwell attributed to a demo ad, channel, and program id, and shows in Velo's results view. |
| 10 | Samo profile live and test-called | Tiffany wires + verifies | A test call routes to the business's Samo profile. |
| 11 | AnswerGate queue created and test-drafted | Tiffany wires + verifies | A test message lands in the business's AnswerGate queue. |
| 12 | Group Office company page + named CEO + daily report flowing | Chad builds, Tiffany verifies | The daily report generates: date, ads run, per-channel, signups attributed, best/worst performer. |
| 13 | Facebook Page connected | Tiffany wires + verifies | The connector accepts the Facebook Page post payload: channel, message, link, scheduled time. |
| 14 | Instagram connected | Tiffany wires + verifies | The connector accepts the Instagram post payload: caption, link, scheduled time. |
| 15 | Website promo slot connected | Tiffany wires + verifies | The promo-slot payload is accepted for the business's own site. |
| 16 | YouTube channel — exists? create if not | Tiffany wires + verifies | The channel exists. The same vertical video runs as a Short (organic, free) from day one; the Shorts payload shape is ready. |
| 17 | TikTok / Google marked planned, not activated | Chad builds | The planned-channels list shows them `planned`. Paid YouTube and Google Search come only after Meta creative is proven. |
| 18 | Stripe payment path verified where the business sells | Tiffany verifies | A test payment — or the demo payment traced to its ad — succeeds and lands in Tendwell with its transaction id. |
| 19 | Credentials in the Secure Vault | Sam / Tiffany | Every password, key, and token the machine needs sits in Sam's Vault. This doc and the repo contain no secrets. Proof is the vault holding them, never a paste. |
| 20 | Launch sequence card set — organic test month → reaction review with Sam → paid decision gate | Sam (gate) | Dates are set (organic month start), the review with Sam is scheduled, paid channels stay off until Sam judges the month successful. |

## 3. Timing standard

The checklist is designed to run in ONE working pass — a single sitting, in order. These steps legitimately take longer. They are KNOWN-WAIT items, not blockers to starting the pass:

- **Platform approvals (Meta Marketing API, Google Ads API, TikTok)** — PREP ONLY until Sam says go. The prep is a requirements checklist; nothing is filed under Sam's accounts until he says so. Approval lead time is set by the platform at filing and is never promised in advance.
- **DNS propagation + certificate issuance** — minutes to hours. Verify live (item 1) before calling the site connected.
- **YouTube channel creation** — minutes, same day. Create it inside the pass if it does not exist (item 16).
- **Sam's approval gate (item 7)** — waits on Sam, not on the machine. Book the review when the ad set is ready; the queue holds meanwhile.
- **Paid decision gate (item 20)** — about a month of organic reaction, then Sam judges. Paid stays off until then.

## 4. Proof rule

The Cruise launch on Monday Dec 28, 2026 is this playbook's live proof. Any step Monday exposes as missing or wrong gets written into this playbook the same day, marked as a Cruise lesson:

> Cruise lesson — Dec 28, 2026: …

Nothing from Monday stays as hallway knowledge. If it is not in this file, it did not happen.

---

*This playbook posts nothing, buys nothing, and files nothing. It is a diagram and a checklist. The Cruise is the only business on the machine until its test proves the system.*
