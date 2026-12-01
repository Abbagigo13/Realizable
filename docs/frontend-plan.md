# Realizable: Frontend Plan

Product: paste a Solana wallet or treasury address and see what its tokens are worth on paper versus what you could actually sell them for. Hackathon track: Long Tail, Trading & Financial Markets. Data by Coingecko API.

Status: plan only. No UI code has been written.

---

## 1. Design direction

### Styles considered

| Style | What it gives | Verdict |
| --- | --- | --- |
| Neon trading terminal (green on black) | Feels like a trading tool | Reject. Every crypto dashboard looks like this and it reads as generic. |
| Soft consumer glass (Arc Light) | Friendly, calm | Reject for the main surface. Wrong tone for a risk tool, though one friendly touch survives in the empty states. |
| Editorial fintech (serif headlines, hairline rules, mono labels) | Looks credible and authored, like a research publication | Choose as the base. Matches your reference. |
| Dense data terminal (tight tables, small type) | Fast scanning for power users | Choose for the dashboard interior only. |
| Brutalist or retro | Memorable | Reject. Hard to keep readable on mobile. |

### Chosen combination

Editorial landing page + dense terminal dashboard, in one dark system. The landing page uses large serif type and generous space. The dashboard keeps the same colors and type but tightens spacing and numbers. This follows your reference image: near-black canvas, thin vertical rails, mono section labels, big stat blocks, a violet call-to-action band.

One idea carries the whole identity: the **gap**. Every screen shows paper value and realizable value side by side, and the difference between them is the one thing drawn in orange.

---

## 2. Visual identity

### Color (tokens go in `src/index.css`, defined once)

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#0A0A0F` | Page canvas |
| `--bg-raised` | `#111118` | Cards, table header |
| `--surface` | `rgba(255,255,255,0.03)` | Inner fields, rows on hover |
| `--hairline` | `rgba(255,255,255,0.07)` | Rules, rails, card borders |
| `--ink` | `#F4F2F8` | Primary text |
| `--muted` | `#A7A3B8` | Body copy, secondary text |
| `--subtle` | `#75718A` | Labels, captions |
| `--violet` | `#8B3DFF` | Brand, primary button, selected state |
| `--violet-soft` | `#B58CFF` | Links, focus ring, chart line |
| `--ember` | `#FF6A2B` | The gap only (paper minus realizable) |
| `--success` | `#7BD88F` | Positive change, healthy liquidity |
| `--danger` | `#F2545B` | Errors, severe risk flags |

Rules:
- Violet is the brand. Ember is not a second brand color. It marks the gap and nothing else.
- In the first viewport, accent appears twice at most: the violet button and the ember gap number.
- Green and red are semantic only. Charts use one violet line plus semantic green and red.
- No rainbow gradients. The only gradient is the violet-to-ember halftone on the closing call-to-action band.

### Typography

| Role | Font | Notes |
| --- | --- | --- |
| Display | Instrument Serif | Landing headlines and the hero numbers. Tight tracking (`-0.02em` to `-0.04em`). |
| Body and UI | DM Sans | Controls, tables, body copy. Under 65ch per line. |
| Mono | JetBrains Mono | Addresses, section labels (all caps, `0.08em` tracking), API paths, code blocks. |

All money, percentages and addresses use `tabular-nums`. Fonts load from `index.html`, never from a runtime style tag.

### Icons, texture, illustration
- Icons: `lucide-react` for UI. Real token logos come from the Coingecko response, with an initials fallback. No emojis.
- Texture: two thin vertical rails framing the content column (as in your reference), hairline section dividers, a very faint grain on the hero. A halftone dot pattern on the closing band, drawn in CSS or SVG.
- Illustration: no stock imagery. The signature graphic is the **gap ladder**, a row of paired bars per token (outlined bar for paper value, filled violet bar for realizable value, ember cap for the difference). It is drawn in SVG from real data. Where the landing page needs it before the user enters an address, it loads a live sample from a public token and says so.

### Honesty rules for visuals
- No made-up numbers anywhere. Landing stats are Coingecko's published coverage (tokens, networks, exchanges) with attribution, not our usage claims.
- Estimates are labeled as estimates. Anything derived from pool math carries an "Estimated" tag with a tooltip explaining the method.
- "Data by Coingecko API" appears in the footer and next to every data-bearing panel.

---

## 3. Layout architecture

### Routes

| Route | Page |
| --- | --- |
| `/` | Landing (all marketing and docs sections as anchors) |
| `/app` | Address entry (the dashboard's empty state) |
| `/app/wallet/:address` | Portfolio view, shareable by path |
| `/app/token/:mint?wallet=` | Token detail and unwind planner |
| `/docs`, `/docs/:slug` | Documentation and API reference |

Addresses are public, so they are safe in the path. Nothing secret goes in a URL. Routing needs `react-router-dom` (one new dependency).

### Landing page sections (top to bottom)

| Section | Purpose | Content and layout |
| --- | --- | --- |
| Hero | Overview: what it is and the problem | Serif headline "Know what you can actually sell." One address input as the primary action. Gap ladder underneath. |
| Problem strip | Why paper value misleads | Three short statements and one worked example with a real token pulled live. |
| How it works | The workflow, step by step | Four numbered steps on a horizontal rail (stacked on mobile): Paste address, Read the pools, Size the exit, Plan the unwind. |
| Features | Important capabilities | Bento grid of 6: Realizable value, Safe position size, Wash-volume check, Holder concentration, Unwind plan, Live liquidity alerts. |
| Architecture | Technical architecture | One SVG diagram: Browser, Realizable server (key held here), Coingecko REST and WebSocket, Solana RPC, Jupiter. Short caption per arrow. |
| Documentation | Technical guides | Card grid linking to doc pages: Methodology, Data sources, Limits and accuracy, Security. |
| API Reference | Endpoints, auth, examples | Two-column: endpoint list on the left, request and response samples on the right with a copy button. Documents our server routes, plus the Coingecko endpoints we call. |
| Getting Started | Install and setup | Numbered steps with copyable commands: clone, add `.env`, run. Shows `.env.example`, never a key. |
| FAQ | Common questions | Accordion, 8 to 10 questions (how accurate, what is estimated, do you hold my funds, which pools, what about tokenized stocks, rate limits). |
| Closing band | One last prompt | Violet halftone band with the address input again. |
| Footer | Links and attribution | Sections, GitHub, "Data by Coingecko API", hackathon credit. |

### Navigation
- Landing top bar: wordmark left, anchor links center (How it works, Features, Docs, API, FAQ), "Open app" button right. Sticky, with a hairline that appears on scroll.
- App top bar: wordmark, an address chip with copy, a small live-source badge (live dot, "Updated 8s ago"), and a link back to docs.
- Docs: left sidebar on desktop, a collapsible "On this page" header on mobile.

### Dashboard layout (desktop)
Two panels. Left is sticky: the dominant object, a hero card with paper value, realizable value, and the gap in ember. Right is scrollable: holdings table, then unwind plan, then alerts. Each screen has one dominant object and one primary button.

### Responsive behavior
- Desktop (1024px and up): rails, two-panel dashboard, table.
- Tablet: single column, hero card stops being sticky.
- Mobile: rebuilt, not squeezed. See section 7.

---

## 4. Interaction design

- Page entrance: opacity plus 8px upward translate, staggered by 40ms for list rows. Nothing animates `width`, `height`, `margin` or `padding`.
- Numbers: the hero values roll to new values only when live data actually changes. A short color pulse shows direction.
- Hover: rows lift to `--surface`; cards brighten their hairline. Buttons scale to `0.98` on press. Hover scale never exceeds `1.02`.
- Gap ladder: bars grow in once on first load (transform-based), then only react to real updates.
- Scroll: the sticky nav gains its hairline. Section labels fade in. No scroll-jacking.
- Micro-interactions: copy-address check mark, a tooltip on every "Estimated" tag, slider thumb that shows the live dollar and impact figure while you drag.
- Reduced motion: all non-essential motion is turned off under `prefers-reduced-motion`.
- Never animate fake progress. Loading and transaction states follow real events only.

---

## 5. Component design

| Component | Design |
| --- | --- |
| Address input | Large field, mono text, paste button, inline validation for Solana address format, one violet "Analyze" button. Example addresses as chips only if they are real and labeled. |
| Hero value card | Paper value, realizable value, ember gap with percent. One sentence of context beneath. |
| Holdings table | Columns: token, balance, paper, realizable, gap, safe size, risk. Sortable headers, sticky header, tabular numbers. Risk shown as a small labeled chip, never color alone. |
| Token detail | Header with logo and price; depth chart; slippage curve with a size slider; pool list with liquidity and wash-volume flag; top-holder concentration bar. |
| Charts | Inline SVG for sparklines, the gap ladder and the slippage curve. A line chart library only if the live liquidity chart needs it. One violet line, semantic green and red, scrub shows exact time and value. |
| Unwind planner | Target size, max impact slider, chunk schedule as a vertical timeline, total expected USDC, and the single primary button. |
| Modal and sheet | Desktop: centered modal with backdrop and escape key. Mobile: bottom sheet with a drag handle. Focus is trapped and restored. |
| Buttons | Primary violet, secondary outlined hairline, ghost text. Each has default, hover, pressed, focus (violet-soft ring), disabled and loading states. 44px minimum tap target. |
| Forms | Native inputs with visible labels, inline errors under the field, no placeholder-only labels. |
| Tags | "Estimated", "Live", "Low liquidity", "Concentrated holders", "Wash volume suspected". |
| Code block | Mono, copy button, language label, horizontal scroll on mobile. |
| Toasts | `sonner`, secondary notifications only (copied, link shared). |

---

## 6. State design

| State | Treatment |
| --- | --- |
| Loading | Skeletons shaped like the final content: hero card, table rows, chart area. A short line says what is loading ("Reading pools for 14 tokens"). Skeleton count comes from real token count once known. |
| Partial | Rows appear as each token resolves. Unresolved rows show a quiet skeleton, not a spinner. |
| Empty, no address | Friendly empty state in the hero input, with one sentence on what you will see. |
| Empty, wallet has no tokens | "No SPL tokens found at this address." with a way to try another address. |
| Token with no pools | Row stays in the table with "No tradable pool found", realizable value shown as unavailable rather than zero. |
| Error, bad address | Inline under the field, input kept. |
| Error, rate limited | Banner with retry time taken from the response, auto-retry once. |
| Error, API down | Stable layout, a clear "Couldn't reach Coingecko" message, retry button. Last good data stays visible and is marked stale. |
| Stream disconnected | Live badge turns to "Reconnecting", then "Paused" with a manual reconnect button. |
| Success | Copy confirmations, a clear "Plan ready" state with a real summary. A swap success state is shown only with a real transaction and a real explorer link. |

---

## 7. Mobile experience

Designed mobile-first, then expanded.

- Holdings become **cards**, one per token: logo and name, paper and realizable value in two columns, gap beneath, risk chip. Tap opens a bottom sheet with details.
- The hero value card is at the top, not sticky. A compact bar showing only realizable value sticks after scrolling past it.
- Bottom tab bar in the app: Portfolio, Alerts, Docs.
- The token slippage slider is full width with a large thumb and a live readout above it.
- The landing nav collapses to a full-screen menu. Hero input stays visible without scrolling.
- Code and API blocks scroll horizontally. Docs sidebar becomes a top disclosure.
- 44px minimum tap targets, `min-h-dvh`, safe-area padding for the bottom bar, no hover-only information.
- Test widths: 360, 390, 768, 1024, 1440.

---

## 8. Documentation and API reference content

Documentation pages: Methodology (how realizable value is calculated), Data sources, Accuracy and limits (constant-product assumption, concentrated-liquidity caveat, Jupiter quote cross-check), Security (key held server-side, read-only analysis, nothing custodied), Troubleshooting.

API reference, our own routes (names are proposed): wallet portfolio, single token analysis, unwind plan. Each entry shows method, path, parameters, an example request and a response. Auth section explains that the Coingecko key lives on the server only. A second table lists the Coingecko endpoints we call and which part of the screen each powers. Exact Coingecko endpoint paths and limits are checked in their docs before they are written down.

---

## 9. Accessibility and quality bar
- Contrast of 4.5:1 for body text on every surface.
- Risk is never conveyed by color alone.
- Full keyboard path through the input, table sort, sheet and planner.
- Visible focus ring on every control.
- Semantic landmarks and table markup.
- Page weight: no heavy chart library on the landing route.

---

## 10. Proposed file structure

```
src/
  main.tsx, App.tsx            thin composition and routes
  index.css                    tokens, fonts, grain, rails
  pages/                       Landing, AppHome, Wallet, Token, Docs
  components/
    landing/                   Hero, Problem, HowItWorks, Features, Architecture, ApiReference, GettingStarted, Faq, ClosingBand
    app/                       AddressInput, HeroValue, HoldingsTable, HoldingCard, TokenDetail, UnwindPlanner, LiveBadge
    ui/                        Button, Tag, Sheet, Modal, Skeleton, CodeBlock, Accordion
    charts/                    GapLadder, Sparkline, SlippageCurve, DepthChart
  hooks/                       usePortfolio, useTokenAnalysis, useLiveStream
  lib/                         format, api client, risk, slippage math
```

---

## 11. Build order
1. Tokens, fonts, rails, base components (buttons, tags, skeletons).
2. Landing page, top to bottom, with live hero sample.
3. App shell and address input, loading and error states.
4. Portfolio view (table and mobile cards), then token detail.
5. Unwind planner and live alerts.
6. Docs and API reference pages.
7. Responsive pass, accessibility pass, design review.

## 12. Open decisions for you
- Product name: "Realizable" is a working title. Keep it or rename?
- Serif display font: Instrument Serif is my pick. Happy to swap for something warmer or sharper.
- Include a light theme? I recommend dark only for the hackathon.
- Docs depth: full pages, or one long page with anchors? I recommend full pages for Methodology and API, anchors for the rest.
