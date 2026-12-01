import { RefreshCw, SearchX, ServerCrash } from 'lucide-react'
import { ApiError } from '@/lib/api'
import { Button, ButtonLink } from '@/components/ui/Button'
import { StateCard } from '@/components/app/StateCard'

interface Props {
  error: unknown
  onRetry: () => void
  retrying?: boolean
  notFoundTitle?: string
  notFoundBody?: string
  backTo?: string
}

export function ApiErrorCard({ error, onRetry, retrying, notFoundTitle = 'Nothing found', notFoundBody = 'No data was found for this request.', backTo = '/app' }: Props) {
  const kind = error instanceof ApiError ? error.kind : 'server'

  if (kind === 'not_found') {
    return <StateCard icon={SearchX} title={notFoundTitle} body={notFoundBody} actions={<ButtonLink to={backTo}>Go back</ButtonLink>} />
  }

  let title = 'Something went wrong'
  let body = 'The server returned an unexpected response. Try again, and if it keeps happening, check the server logs.'
  if (kind === 'unreachable') {
    title = 'Couldn\u2019t reach the server'
    body = 'The Realizable server did not respond. Check your connection and try again.'
  } else if (kind === 'rate_limited') {
    const wait = error instanceof ApiError && error.retryAfterSeconds ? `Try again in ${error.retryAfterSeconds} seconds.` : 'Try again in a moment.'
    title = 'Rate limited'
    body = `The data provider is limiting requests. ${wait}`
  } else if (kind === 'unprocessable' && error instanceof Error) {
    title = 'Can\u2019t plan this'
    body = error.message
  }

  return (
    <StateCard
      tone="danger"
      icon={ServerCrash}
      title={title}
      body={body}
      actions={
        <Button onClick={onRetry} loading={retrying}>
          <RefreshCw className="h-4 w-4" aria-hidden />
          Try again
        </Button>
      }
    />
  )
}
