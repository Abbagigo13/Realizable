export type ApiErrorKind = 'unreachable' | 'rate_limited' | 'not_found' | 'unprocessable' | 'unauthorized' | 'server'

export class ApiError extends Error {
  kind: ApiErrorKind
  retryAfterSeconds?: number

  constructor(kind: ApiErrorKind, message: string, retryAfterSeconds?: number) {
    super(message)
    this.kind = kind
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/** Call the Realizable server. Maps every failure to an ApiError the screens can explain. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, init)
  } catch {
    throw new ApiError('unreachable', 'Could not reach the Realizable server.')
  }
  const isJson = (response.headers.get('content-type') ?? '').includes('application/json')
  const body = isJson ? ((await response.json()) as { error?: string }) : null

  if (response.status === 429) {
    const retry = Number(response.headers.get('retry-after'))
    throw new ApiError('rate_limited', body?.error ?? 'Rate limited.', Number.isFinite(retry) && retry > 0 ? retry : undefined)
  }
  if (response.status === 401) throw new ApiError('unauthorized', body?.error ?? 'Sign in again to continue.')
  if (response.status === 404) throw new ApiError('not_found', body?.error ?? 'Not found.')
  if (response.status === 422) throw new ApiError('unprocessable', body?.error ?? 'This request cannot be planned.')
  if (!isJson && response.status >= 500) throw new ApiError('unreachable', 'Could not reach the Realizable server.')
  if (!response.ok || !isJson) throw new ApiError('server', body?.error ?? 'The server returned an unexpected response.')
  return body as T
}
