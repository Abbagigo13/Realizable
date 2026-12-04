import { existsSync, readFileSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

// In production one process serves both the built site and the API, so a host needs only one port.
// Locally the Vite dev server serves the site and proxies /api to this server, so this is switched off.
const DIST = resolve(process.cwd(), 'dist')

export const staticEnabled = process.env.NODE_ENV === 'production' && existsSync(join(DIST, 'index.html'))

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
}
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.map'])
const SECURITY_HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' }

interface Cached {
  body: Buffer
  gzip: Buffer | null
  mtime: number
}
const cache = new Map<string, Cached>()

function load(file: string): Cached {
  const mtime = statSync(file).mtimeMs
  const hit = cache.get(file)
  if (hit && hit.mtime === mtime) return hit
  const body = readFileSync(file)
  const entry = { body, gzip: COMPRESSIBLE.has(extname(file)) && body.length > 1024 ? gzipSync(body) : null, mtime }
  cache.set(file, entry)
  return entry
}

/** Resolve a request path to a file inside dist, or null. Never leaves the dist folder. */
function locate(pathname: string): string | null {
  let decoded: string
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null
  const file = resolve(DIST, `.${normalize(`/${decoded}`)}`)
  if (file !== DIST && !file.startsWith(DIST + sep)) return null
  try {
    return statSync(file).isFile() ? file : null
  } catch {
    return null
  }
}

/** Serve the site. Unknown paths without a file extension get index.html so deep links and refreshes work. */
export function serveStatic(req: IncomingMessage, res: ServerResponse, pathname: string): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD', ...SECURITY_HEADERS })
    res.end()
    return
  }

  let file = locate(pathname)
  if (!file && extname(pathname) === '') file = join(DIST, 'index.html')
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS })
    res.end('Not found')
    return
  }

  const ext = extname(file)
  const entry = load(file)
  const hashed = file.includes(`${sep}assets${sep}`)
  const wantsGzip = entry.gzip !== null && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))
  const body = wantsGzip && entry.gzip ? entry.gzip : entry.body
  res.writeHead(200, {
    'content-type': TYPES[ext] ?? 'application/octet-stream',
    'content-length': body.length,
    'cache-control': hashed ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    vary: 'accept-encoding',
    ...(wantsGzip ? { 'content-encoding': 'gzip' } : {}),
    ...SECURITY_HEADERS,
  })
  res.end(req.method === 'HEAD' ? undefined : body)
}
