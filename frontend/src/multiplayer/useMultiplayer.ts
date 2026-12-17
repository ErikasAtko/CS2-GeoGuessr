import { useEffect, useRef, useState } from 'react'
import type { HubConnection } from '@microsoft/signalr'
import {
  changeLobbyMaps,
  createGuestSession,
  createLobby,
  getCurrentSession,
  joinLobby,
  leaveLobby,
  setReady,
  startMatch,
  submitMatchGuess,
} from './api'
import { failureMessage } from '../failure'
import { createConnection, joinLobbyGroup } from './connection'
import { loadGuest, saveGuest } from './guestStorage'
import { useAutoAdvance } from './useAutoAdvance'
import type { GuestSessionDto, LobbyDto, PlayerStandingDto, RoundCompletedDto, StartMatchResultDto } from './types'
import type { AuthSessionDto, GuessPoint } from '../types'

export type MultiplayerScreen = 'nickname' | 'lobby' | 'playing' | 'roundResult' | 'finished'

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
const STILL_IN_MATCH_MESSAGE = "You are still in a match, so you can't join another lobby until it ends."

// The server's reason as a plain sentence; no answer at all gets the usual "could not reach the server" advice.
function errorText(action: string, error: unknown) {
  if (error instanceof TypeError || !(error instanceof Error)) return failureMessage(action, error)
  return error.message
}

interface CurrentMatch {
  matchId: number
  lobbyId: number
  totalRounds: number
  round: StartMatchResultDto['round']
}

export function useMultiplayer(account: AuthSessionDto | null = null, intent: MultiplayerIntent = null) {
  const [guest, setGuest] = useState<GuestSessionDto | null>(loadGuest)
  // The guest first: a tab that is playing as one stays that player after a reload, even if someone has
  // logged in from another tab since. Opening multiplayer while logged in drops the guest (see App).
  const identity =
    guest ?? (account && { playerId: account.playerId, nickname: account.username, token: account.token })
  const [screen, setScreen] = useState<Exclude<MultiplayerScreen, 'nickname'>>('lobby')
  const [lobby, setLobby] = useState<LobbyDto | null>(null)
  const [match, setMatch] = useState<CurrentMatch | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [roundResult, setRoundResult] = useState<RoundCompletedDto | null>(null)
  const [standings, setStandings] = useState<PlayerStandingDto[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [startingMatch, setStartingMatch] = useState(false)
  const [settingReady, setSettingReady] = useState(false)
  const [reconnects, setReconnects] = useState(0)
  const [exit, setExit] = useState<MultiplayerExit | null>(null)

  const connectionRef = useRef<HubConnection | null>(null)

  // On a fresh page load the stored identity's token is all there is - the lobby/match it was in
  // is gone until this resolves it, which is also what lets the hub-connection effect below run.
  // A player who is not in a lobby yet then gets the one they came for: a new one, or the code they typed.
  useEffect(() => {
    if (!identity) return
    let cancelled = false
    // Whatever went wrong before, like a refused nickname, was about who the player was until now.
    setError(null)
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
        if (session.match) {
          setMatch(session.match)
          setScreen('playing')
        }
      })
      .catch((e) => {
        if (!cancelled) leaveWith(errorText('find your lobby', e))
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity?.token])

  useEffect(() => {
    if (!lobby || !identity) return

    // React StrictMode mounts, cleans up and mounts again in dev. Stopping the first connection
    // aborts its in-flight start(), and that rejection must not show up as an error on screen.
    let cancelled = false
    const connection = createConnection()
    connectionRef.current = connection

    connection.on('LobbyUpdated', (dto: LobbyDto) =>
      dto.members.some((m) => m.playerId === identity.playerId) ? setLobby(dto) : noLongerInLobby(REMOVED_MESSAGE),
    )
    connection.on('MatchStarted', enterMatch)
    connection.on('RoundCompleted', (dto: RoundCompletedDto) => {
      setRoundResult(dto)
      setError(null)
      setScreen('roundResult')
    })
    // On the last round this arrives right after RoundCompleted. Stay on the round results so
    // players can see where the last location was; they move on with showStandings().
    connection.on('MatchFinished', (dto: PlayerStandingDto[]) => {
      setStandings(dto)
      setScreen((current) => (current === 'roundResult' ? current : 'finished'))
    })

    joinLobbyGroup(connection, lobby.id, identity.token, () => setReconnects((n) => n + 1)).catch((e) => {
      if (!cancelled) setError(errorText('connect to the lobby', e))
    })

    return () => {
      cancelled = true
      connection.stop()
    }
    // Only (re)connect when the lobby itself changes, not on every member-list update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lobby?.id])

  // Broadcasts sent while the connection was gone never reach this tab, so after a reconnect it asks what it
  // missed: a player away for more than a few seconds has left the lobby, the same as closing the tab; the
  // match may have started, and then everyone else is waiting for this player's guess; or the members or the
  // host changed.
  useEffect(() => {
    if (reconnects === 0 || screen !== 'lobby' || !lobby || !identity) return
    let cancelled = false
    getCurrentSession(identity.token)
      .then((session) => {
        if (cancelled) return
        if (session?.lobby.id !== lobby.id) return noLongerInLobby(DISCONNECTED_MESSAGE)
        setLobby(session.lobby)
        if (session.match) enterMatch(session.match)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnects])

  // Nothing left to show here. Clearing the lobby also closes its connection (see above).
  const leaveWith = (message: string | null) => {
    setLobby(null)
    setExit({ message })
  }

  const noLongerInLobby = (message: string) => leaveWith(message)

  const enterLobby = () => {
    if (intent?.kind === 'join') return joinLobbyAction(intent.joinCode)
    if (intent?.kind === 'create') return createLobbyAction()
    leaveWith(null)
  }

  const enterMatch = (started: CurrentMatch) => {
    setMatch(started)
    setSubmitted(false)
    setRoundResult(null)
    setStandings(null)
    setStartingMatch(false)
    setError(null)
    setScreen('playing')
  }

  const identify = (nickname: string) => {
    createGuestSession(nickname)
      .then((session) => {
        saveGuest(session)
        setGuest(session)
      })
      .catch((e) => setError(errorText('save your nickname', e)))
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

  // Its live updates stop first: the others hear about the leave, and this tab has no need to see itself go.
  // If the request fails the player is still in the lobby: joining with its code resumes it, and creating a lobby
  // or joining another leaves it first.
  const leaveLobbyAction = async () => {
    if (!identity || !lobby) return
    connectionRef.current?.stop()
    await leaveLobby(identity.token, lobby.joinCode).catch(() => {})
  }

  const startMatchAction = () => {
    if (!identity || !lobby || startingMatch) return
    // Disabled until MatchStarted arrives, so a double click can't send a second start.
    // No other local state update here: the MatchStarted broadcast drives every connection in
    // the group, including this one, so the host transitions the same way everyone else does.
    setStartingMatch(true)
    setError(null)
    startMatch(identity.token, lobby.joinCode).catch((e) => {
      setError(errorText('start the match', e))
      setStartingMatch(false)
    })
  }

  const setReadyAction = (ready: boolean) => {
    if (!identity || !lobby || settingReady) return
    setSettingReady(true)
    setError(null)
    setReady(identity.token, lobby.joinCode, ready)
      .then(setLobby)
      .catch((e) => setError(errorText('update your ready status', e)))
      .finally(() => setSettingReady(false))
  }

  const changeMapsAction = (mapCodes: string[]) => {
    if (!identity || !lobby) return
    setError(null)
    changeLobbyMaps(identity.token, lobby.joinCode, mapCodes)
      .then(setLobby)
      .catch((e) => setError(errorText('change the maps', e)))
  }

  // Takes the point directly rather than reading it back from state, since the caller just
  // picked it in the same click and a separate "set pending, then submit" pair would read a
  // stale value until React re-renders.
  const submitGuess = (point: GuessPoint) => {
    if (!identity || !match || submitted) return
    setSubmitted(true)
    setError(null)
    submitMatchGuess(identity.token, match.matchId, match.round.roundNumber, point.x, point.y).catch((e) => {
      setError(errorText('send your guess', e))
      setSubmitted(false)
    })
  }

  const upcomingRound = screen === 'roundResult' ? (roundResult?.nextRound ?? null) : null
  const autoAdvanceSeconds = useAutoAdvance(upcomingRound, (nextRound) => {
    setMatch((m) => (m ? { ...m, round: nextRound } : m))
    setSubmitted(false)
    setRoundResult(null)
    setError(null)
    setScreen('playing')
  })

  const showStandings = () => {
    if (standings) setScreen('finished')
  }

  const isHost = lobby?.members.find((m) => m.playerId === identity?.playerId)?.isHost ?? false
  // Finding the player's lobby, leaving an old one, or creating or joining: going home now would leave them in it.
  const enteringLobby = !!identity && !lobby && !exit

  return {
    screen: identity ? screen : 'nickname',
    identity,
    lobby,
    match,
    submitted,
    roundResult,
    standings,
    error,
    isHost,
    enteringLobby,
    startingMatch,
    settingReady,
    autoAdvanceSeconds,
    exit,
    identify,
    changeMapsAction,
    leaveLobbyAction,
    setReadyAction,
    startMatchAction,
    submitGuess,
    showStandings,
  }
}
