import { ApiError } from '../api'
import { errorText } from '../failure'
import { getCurrentSession, getMatchSummary } from './api'
import type { PlayerIdentity } from './useGuestIdentity'
import type { useMatch } from './useMatch'
import type { LobbyDto } from './types'

const WAITING = 'Waiting'

/**
 * Broadcasts sent while the connection was gone never reach this tab, so after a reconnect during a match it asks
 * what it missed: guesses or whole rounds, the end of the match, the host opening the lobby again after it, or the
 * match being deleted because everyone was gone for too long.
 */
export function useMatchCatchUp(
  identity: PlayerIdentity | null,
  lobby: LobbyDto | null,
  { match, resumeMatch, matchEnded }: ReturnType<typeof useMatch>,
  onReopened: (lobby: LobbyDto) => void,
  onMatchGone: () => void,
  setError: (message: string | null) => void,
) {
  return async () => {
    if (!identity || !lobby || !match) return
    try {
      const session = await getCurrentSession(identity.token)
      if (session?.lobby.id === lobby.id) {
        if (session.match) return resumeMatch(session.match)
        if (session.lobby.status === WAITING) return onReopened(session.lobby)
      }
      matchEnded(match.matchId, await getMatchSummary(identity.token, match.matchId))
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return onMatchGone()
      setError(errorText('catch up with the match', e))
    }
  }
}
