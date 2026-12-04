import { describe, expect, test } from 'bun:test'
import { matchOrigin, parseOrigins } from '../server/cors'

describe('origin matching', () => {
  const allowed = parseOrigins('https://realizable.vercel.app/, https://*.vercel.app')

  test('exact origins are echoed back', () => {
    expect(matchOrigin('https://realizable.vercel.app', allowed)).toBe('https://realizable.vercel.app')
  })

  test('the wildcard covers preview deployments of the allowed domain only', () => {
    expect(matchOrigin('https://realizable-git-main-me.vercel.app', allowed)).toBe('https://realizable-git-main-me.vercel.app')
    expect(matchOrigin('https://evil.com', allowed)).toBeNull()
    expect(matchOrigin('https://vercel.app.evil.com', allowed)).toBeNull()
    expect(matchOrigin('https://evilvercel.app', allowed)).toBeNull()
    expect(matchOrigin('http://x.vercel.app', allowed)).toBeNull()
  })

  test('the bare domain does not match the wildcard', () => {
    expect(matchOrigin('https://vercel.app', parseOrigins('https://*.vercel.app'))).toBeNull()
  })

  test('nothing is allowed when the list is empty or the origin is odd', () => {
    expect(matchOrigin('https://realizable.vercel.app', [])).toBeNull()
    expect(matchOrigin(undefined, allowed)).toBeNull()
    expect(matchOrigin('null', allowed)).toBeNull()
    expect(matchOrigin('https://user:pw@realizable.vercel.app', allowed)).toBeNull()
  })

  test('a single label wildcard cannot be used to match every site', () => {
    expect(matchOrigin('https://evil.com', parseOrigins('https://*.com'))).toBeNull()
  })
})
