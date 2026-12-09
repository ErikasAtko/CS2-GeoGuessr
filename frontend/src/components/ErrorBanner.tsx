import type { Failure } from '../hooks/useGame'
import Button from './Button'

interface Props {
  failure: Failure
}

/** Says what went wrong and offers to try the same thing again. role="alert" makes screen readers announce it. */
export default function ErrorBanner({ failure }: Props) {
  return (
    <div className="error-banner" role="alert">
      <p>{failure.message}</p>
      <Button variant="outline" onClick={failure.retry}>
        Try again
      </Button>
    </div>
  )
}
