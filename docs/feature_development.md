# Feature development

How to add to Realizable without breaking its rules. Read [architecture.md](./architecture.md) and [implementation.md](./implementation.md) first.

## Principles

1. **Never fabricate.** No fake balances, prices, charts, addresses or progress. If data is missing, say so.
2. **Unknown is `null`, not zero.** Show "Unavailable".
3. **Label estimates.** Anything from pool maths carries an "Estimated" mark, and the docs say how it is computed.
4. **Keys stay on the server.** Anything with a secret goes through `server/`.
5. **One source for the maths.** Impact formulas live in `shared/impact.ts` only.
6. **Real states.** Loading, error, empty and success each have a screen. Progress follows real events.
7. **Credit the data.** Show "Data by Coingecko API" where its data appears.

## Checklist for any feature

1. Write down what the user does and what they see, including empty, loading and error states.
2. Decide where the data comes from. Reuse an existing server function when one fits.
3. Add or extend the server function, with a cache lifetime that matches how fast the data changes.
4. Add the route in `server/index.ts` with input validation and error mapping.
5. Add types in `src/lib/types.ts` and keep them identical to the server's response.
6. Build the UI in small components. Follow the tokens in `src/index.css` and the rules in [frontend-plan.md](./frontend-plan.md).
7. Add unit tests for any pure logic, and smoke tests for the route.
8. Run `bun run check` and `bun run test`.
9. Update the docs: [api.md](./api.md), the in-app docs in `src/content/docs.tsx`, the landing page API section, and the README if the feature is user visible.

## Recipes

### Add a risk flag

1. Add the flag name to `RiskFlag` in `src/lib/types.ts` and a label in `src/components/app/Holdings.tsx`.
2. Add a pure function in `server/analysis.ts` that takes plain numbers and returns a boolean.
3. Set the flag in `server/portfolio.ts` (all holdings), or inside `getTokenDepth` in `server/token.ts` if it needs pool or holder data (the 10 largest).
4. Add tests in `tests/analysis.test.ts` for the cases that flag, the cases that do not, and empty data.
5. Explain it on the docs methodology page and in the FAQ.

### Add a Coingecko endpoint

1. Read the endpoint's page in the Coingecko docs and test it with `curl` first. Note which plan it needs.
2. Call it through `cg(path, ttl)` in the right server file. Parse numbers with `num()`.
3. Handle a missing or empty answer without throwing, unless the feature cannot work without it.
4. Add it to the upstream table in [api.md](./api.md) and the API section on the landing page.

### Add a check to the swap safety review

1. Add the check in `src/lib/txVerify.ts` with an id, a status (`pass`, `warn` or `fail`) and plain wording.
2. Make failures mean "do not sign". Use `warn` only when a person can reasonably decide.
3. Add a fixture or a hand built transaction in `tests/txverify.test.ts` that triggers it, and one that must not.
4. Update the table in [security.md](./security.md).

### Add a page

1. Create it in `src/pages/` and add the route in `src/App.tsx`.
2. Give the main area `id="main"` (the skip link jumps to it), one `h1`, and phone-friendly spacing with room for the tab bar.
3. Keep shareable state in the path or query, never in the `#` fragment, and never put secrets in a URL.
4. Add it to the tab bar or header only if people need to reach it directly.

### Add a chart

Use a small SVG component in `src/components/charts/`. Draw from real data, size it from its container so text stays readable on phones, and give it a text description with `role="img"` and `aria-label`. Use one accent plus green and red for direction.

### Add a swap route or a second exit token

Swaps always end in USDC. If you change that, define the new mint in `server/swap.ts` from the issuer's published list, update the result screens, and review [security.md](./security.md) again. A new money path needs a new review.

## Style

- TypeScript with explicit types for props and server responses.
- Tailwind utility classes. Do not add new CSS files.
- Icons from `lucide-react`. No emojis in the interface.
- No `any`, no lint suppressions. Fix the cause.
- Prefer many small files over one large one.
- Text is plain and direct. Avoid jargon on screen, and explain terms in the docs.

## Before you open a pull request

- `bun run check` and `bun run test` pass.
- No secrets, no `.env`, no generated files.
- Docs match the code.
- You have clicked through the changed screens on a desktop width and a phone width.
