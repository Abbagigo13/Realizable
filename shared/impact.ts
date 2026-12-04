// Estimation math shared by the server and the browser, so a slider in the app and the API agree.
//
// Model: a token is sold into constant-product pools. `depthUsd` is the value of the token itself
// sitting in all of its pools (Coingecko's token-side reserve), which is what a sale pushes against.
// Several pools behave like one pool of the summed depth when the sale is split in proportion to
// depth. Fees are not included.

/** Share of the sale value lost to price impact, as a percent. */
export function impactPct(sizeUsd: number, depthUsd: number): number {
  if (sizeUsd <= 0) return 0
  return (sizeUsd / (depthUsd + sizeUsd)) * 100
}

/** USD received for selling `sizeUsd` of a token into pools with `depthUsd` of that token. */
export function realizableUsd(sizeUsd: number, depthUsd: number): number {
  if (sizeUsd <= 0) return 0
  return (depthUsd * sizeUsd) / (depthUsd + sizeUsd)
}

/** Largest sale (in USD of token value) whose price impact stays at or under `limitPct`. */
export function safeSizeUsd(depthUsd: number, limitPct: number): number {
  const p = Math.min(Math.max(limitPct, 0.01), 50) / 100
  return (depthUsd * p) / (1 - p)
}

/**
 * Cost of getting into a position and back out, as a percent of the amount spent. Each leg is its own trade
 * against today's pools: buy `sizeUsd`, then sell what you got. Fees are not included. This is the cost of a
 * round trip at a stable price, not of buying and selling back instantly (which a pool would nearly refund).
 */
export function roundTripLossPct(sizeUsd: number, depthUsd: number): number {
  if (sizeUsd <= 0) return 0
  const buy = sizeUsd / (depthUsd + sizeUsd)
  const held = sizeUsd * (1 - buy)
  const sell = held / (depthUsd + held)
  return (1 - (1 - buy) * (1 - sell)) * 100
}
