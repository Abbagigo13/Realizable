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
