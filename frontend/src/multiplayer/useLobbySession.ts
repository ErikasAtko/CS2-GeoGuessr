import { useEffect, useState } from 'react'
import { errorText } from '../failure'
import { createLobby, getCurrentSession, joinLobby, leaveLobby } from './api'
import type { PlayerIdentity } from './useGuestIdentity'
import type { LobbyDto, StartMatchResultDto } from './types'

/** What opening multiplayer should do once the player is known: make a lobby, join one, or (null) resume one. */
export type MultiplayerIntent = { kind: 'create' } | { kind: 'join'; joinCode: string } | null

/** Multiplayer has nothing left to show, and why (null when there is nothing to tell the player). */
export interface MultiplayerExit {
  message: string | null
}

const DEFAULT_ROUND_COUNT = 5

const DISCONNECTED_MESSAGE = 'You were disconnected, so you are no longer in the lobby.'
// The server only says that the player is out, not why: two tabs logged in to one account are one player.
const REMOVED_MESSAGE = 'You are no longer in the lobby. You may have left it in another tab.'
const MATCH_GONE_MESSAGE = 'Everyone left the match, so it ended without results.'
const STILL_IN_MATCH_MESSAGE = "You are still in a match, so you can't join another lobby until it ends."

/** Getting into a lobby, finding out the player is no longer in it, and leaving multiplayer. */
export function useLobbySession(
  identity: PlayerIdentity | null,
  intent: MultiplayerIntent,
  onMatchFound: (match: StartMatchResultDto) => void,
) {
  const [lobby, setLobby] = useState<LobbyDto | null>(null)
  const [exit, setExit] = useState<MultiplayerExit | null>(null)

  // On a fresh page load the stored identity's token is all there is - the lobby/match it was in
  // is gone until this resolves it, which is also what lets the hub connection open.
  // A player who is not in a lobby yet then gets the one they came for: a new one, or the code they typed.
  useEffect(() => {
    if (!identity) return
    let cancelled = false
    getCurrentSession(identity.token)
      .then((session) => {
        if (cancelled) return
        if (!session) return enterLobby()
        const wantsAnotherLobby =
          intent?.kind === 'create' || (intent?.kind === 'join' && intent.joinCode !== session.lobby.joinCode)
        if (wantsAnotherLobby) {
          if (session.match) return leaveWith(STILL_IN_MATCH_MESSAGE)
          return leaveLobby(identity.token, session.lobby.joinCode)
            .then(() => {
              if (!cancelled) enterLobby()
            })
            .catch((e) => {
              if (!cancelled) leaveWith(errorText('leave your old lobby', e))
            })
        }
        setLobby(session.lobby)
        if (session.match) onMatchFound(session.match)
      })
      .catch((e) => {
        if (!cancelled) leaveWith(errorText('find your lobby', e))
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity?.token])

  // Nothing left to show here. Clearing the lobby also closes its connection.
  const leaveWith = (message: string | null) => {
    setLobby(null)
    setExit({ message })
  }

  const enterLobby = () => {
    if (intent?.kind === 'join') return joinLobbyAction(intent.joinCode)
    if (intent?.kind === 'create') return createLobbyAction()
    leaveWith(null)
  }

  const createLobbyAction = () => {
    if (!identity) return
    createLobby(identity.token, null, DEFAULT_ROUND_COUNT)
      .then(setLobby)
      .catch((e) => leaveWith(errorText('create a lobby', e)))
  }

  const joinLobbyAction = (joinCode: string) => {
    if (!identity) return
    joinLobby(identity.token, joinCode)
      .then(setLobby)
      .catch((e) => leaveWith(errorText('join the lobby', e)))
  }

  const lobbyUpdated = (dto: LobbyDto) =>
    dto.members.some((m) => m.playerId === identity?.playerId) ? setLobby(dto) : leaveWith(REMOVED_MESSAGE)

  const matchGone = () => leaveWith(MATCH_GONE_MESSAGE)

  // Broadcasts sent while the connection was gone never reach this tab, so after a reconnect it asks what it
  // missed: a player away for more than a few seconds has left the lobby, the same as closing the tab; the
  // match may have started, and then everyone else is waiting for this player's guess; or the members or the
  // host changed.
  const checkAfterReconnect = () => {
    if (!lobby || !identity) return
    getCurrentSession(identity.token)
      .then((session) => {
        if (session?.lobby.id !== lobby.id) return leaveWith(DISCONNECTED_MESSAGE)
        setLobby(session.lobby)
        if (session.match) onMatchFound(session.match)
      })
      .catch(() => {})
  }

  const checkForRematch = (onReopened: (lobby: LobbyDto) => void) => {
    if (!lobby || !identity) return
    getCurrentSession(identity.token)
      .then((session) => {
        if (session?.lobby.id === lobby.id) onReopened(session.lobby)
      })
      .catch(() => {})
  }

  return { lobby, exit, lobbyUpdated, matchGone, checkAfterReconnect, checkForRematch }
}
