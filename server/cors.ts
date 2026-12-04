// The site and the API can live on different hosts (for example a site on Vercel and the API on Render).
// Browsers then only let the site call the API if the API names the site in its CORS headers.
// ALLOWED_ORIGINS is a comma separated list of exact origins. One wildcard form is allowed for a whole
// domain, like https://*.vercel.app. Leave it empty when the site and the API share one host.

export function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean)
}

const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

/** Returns the origin to echo back when it is allowed, or null. */
export function matchOrigin(origin: string | undefined, allowed: string[]): string | null {
  if (!origin || allowed.length === 0) return null
  let parsed: URL
  try {
    parsed = new URL(origin)
  } catch {
    return null
  }
  if (parsed.origin === 'null' || parsed.username || parsed.password) return null
  const candidate = parsed.origin.toLowerCase()

  for (const rule of allowed) {
    if (rule === candidate) return parsed.origin
    const star = rule.indexOf('://*.')
    if (star < 0) continue
    const scheme = rule.slice(0, star)
    const suffix = rule.slice(star + 5)
    if (!suffix.includes('.') || `${parsed.protocol.slice(0, -1)}` !== scheme) continue
    const host = parsed.host.toLowerCase()
    if (!host.endsWith(`.${suffix}`)) continue
    const prefix = host.slice(0, host.length - suffix.length - 1)
    if (prefix.length > 0 && prefix.split('.').every((label) => LABEL.test(label))) return parsed.origin
  }
  return null
}
