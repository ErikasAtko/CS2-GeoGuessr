import { useState } from 'react'
import type { AuthSessionDto } from '../types'
import { useGuestIdentity } from './useGuestIdentity'
import { useLobbyActions } from './useLobbyActions'
import { useLobbyConnection } from './useLobbyConnection'
import { useLobbySession, type MultiplayerIntent } from './useLobbySession'
import { useMatch, type MatchPhase } from './useMatch'
import type { StartMatchResultDto } from './types'

export type { MultiplayerExit, MultiplayerIntent } from './useLobbySession'

export type MultiplayerScreen = 'nickname' | MatchPhase

/** Multiplayer for one tab: wires who the player is, their lobby, its live connection and its match together. */
export function useMultiplayer(account: AuthSessionDto | null = null, intent: MultiplayerIntent = null) {
  const [error, setError] = useState<string | null>(null)
  const { identity, identify } = useGuestIdentity(account, setError)
  const game = useMatch(identity, setError)
  const session = useLobbySession(identity, intent, setError, enterMatch)
  const actions = useLobbyActions(identity, session.lobby, session.setLobby, setError)
  const connection = useLobbyConnection(session.lobby?.id ?? null, identity?.token ?? null, {
    onLobbyUpdated: session.lobbyUpdated,
    onMatchStarted: enterMatch,
    onPlayerGuessed: game.playerGuessed,
    onRoundCompleted: game.roundCompleted,
    onMatchFinished: game.matchFinished,
    onReconnected: () => {
      if (game.phase === 'lobby') session.checkAfterReconnect()
    },
    onError: setError,
  })

  // Its live updates stop first: the others hear about the leave, and this tab has no need to see itself go.
  const leaveLobbyAction = () => {
    connection.stop()
    return actions.leaveLobbyAction()
  }

  function enterMatch(started: StartMatchResultDto) {
    game.enterMatch(started)
    actions.matchStarted()
  }

  const { lobby, exit } = session
  const isHost = lobby?.members.find((m) => m.playerId === identity?.playerId)?.isHost ?? false
  // Finding the player's lobby, leaving an old one, or creating or joining: going home now would leave them in it.
  const enteringLobby = !!identity && !lobby && !exit

  return {
    screen: identity ? game.phase : 'nickname',
    identity,
    lobby,
    match: game.match,
    submitted: game.submitted,
    guessedThisRound: game.guessedThisRound,
    roundResult: game.roundResult,
    standings: game.standings,
    error,
    isHost,
    enteringLobby,
    startingMatch: actions.startingMatch,
    settingReady: actions.settingReady,
    autoAdvanceSeconds: game.autoAdvanceSeconds,
    exit,
    identify,
    changeMapsAction: actions.changeMapsAction,
    leaveLobbyAction,
    setReadyAction: actions.setReadyAction,
    startMatchAction: actions.startMatchAction,
    submitGuess: game.submitGuess,
    showStandings: game.showStandings,
  }
}
