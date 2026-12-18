/** A request that failed: what to tell the player, and how to try the same thing again. */
export interface Failure {
  message: string
  retry: () => void
}

// fetch rejects with a TypeError when it gets no answer at all, and api.ts throws a plain Error for an
// error status, so the two causes get different advice.
export function failureMessage(action: string, error: unknown) {
  if (error instanceof TypeError) return `Could not reach the server to ${action}. Check your connection and try again.`
  return `The server could not ${action}. Try again in a moment.`
}

// The server's reason as a plain sentence; no answer at all gets the usual "could not reach the server" advice.
export function errorText(action: string, error: unknown) {
  if (error instanceof TypeError || !(error instanceof Error)) return failureMessage(action, error)
  return error.message
}
