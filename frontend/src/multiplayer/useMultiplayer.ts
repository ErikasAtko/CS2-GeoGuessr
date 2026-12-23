import { useState } from 'react'
import type { AuthSessionDto } from '../types'
import { useGuestIdentity } from './useGuestIdentity'
import { useLobbyActions } from './useLobbyActions'
import { useLobbyConnection } from './useLobbyConnection'
import { useLobbySession, type MultiplayerExit, type MultiplayerIntent } from './useLobbySession'
import { useMatch } from './useMatch'
import { useMatchCatchUp } from './useMatchCatchUp'
import { useMatchMembers } from './useMatchMembers'
import type { LobbyDto, StartMatchResultDto } from './types'

export type { MultiplayerExit, MultiplayerIntent } from './useLobbySession'

const WAITING = 'Waiting'
// Only a tab that knows who plays opens multiplayer (see App), so one that doesn't has nothing to show.
const NO_PLAYER: MultiplayerExit = { message: null }

/** Multiplayer for one tab: wires who the player is, their lobby, its live connection and its match together. */
export function useMultiplayer(account: AuthSessionDto | null = null, intent: MultiplayerIntent = null) {
  const [error, setError] = useState<string | null>(null)
  const identity = useGuestIdentity(account)
  const game = useMatch(identity, setError)
  const session = useLobbySession(identity, intent, enterMatch)
  const actions = useLobbyActions(identity, session.lobby, lobbyChanged, setError)
  const catchUpWithMatch = useMatchCatchUp(identity, session.lobby, game, lobbyReopened, session.matchGone, setError)
  const connection = useLobbyConnection(session.lobby?.id ?? null, identity?.token ?? null, {
    onLobbyUpdated: lobbyChanged,
    onMatchStarted: enterMatch,
    onPlayerGuessed: game.playerGuessed,
    onRoundCompleted: game.roundCompleted,
    onMatchFinished: game.matchFinished,
    onReconnected: () => {
      if (game.phase === 'lobby') session.checkAfterReconnect()
      else if (game.summary) session.checkForRematch(lobbyChanged)
      else void catchUpWithMatch()
    },
    onError: setError,
  })

  // Its live updates stop first: the others hear about the leave, and this tab has no need to see itself go.
  const leaveLobbyAction = () => {
    connection.stop()
    return actions.leaveLobbyAction()
  }

  // A waiting lobby after the match means the host opened it again for a rematch.
  function lobbyChanged(dto: LobbyDto) {
    session.lobbyUpdated(dto)
    if (dto.status === WAITING && game.summary) game.backToLobby()
  }

  // The host opened the lobby again before this tab heard that the match was over.
  function lobbyReopened(dto: LobbyDto) {
    session.lobbyUpdated(dto)
    game.backToLobby()
  }

  function enterMatch(started: StartMatchResultDto) {
    game.enterMatch(started)
    actions.matchStarted()
  }

  const { lobby, exit } = session

  const matchMembers = useMatchMembers(game.phase, lobby)
  const isHost = lobby?.members.find((m) => m.playerId === identity?.playerId)?.isHost ?? false
  // Finding the player's lobby, leaving an old one, or creating or joining: going home now would leave them in it.
  const enteringLobby = !!identity && !lobby && !exit

  return {
    screen: game.phase,
    identity,
    lobby,
    match: game.match,
    submitted: game.submitted,
    guessedThisRound: game.guessedThisRound,
    roundDeadline: game.roundDeadline,
    roundResult: game.roundResult,
    summary: game.summary,
    matchMembers,
    error,
    isHost,
    enteringLobby,
    startingMatch: actions.startingMatch,
    reopening: actions.reopening,
    settingReady: actions.settingReady,
    autoAdvanceSeconds: game.autoAdvanceSeconds,
    exit: identity ? exit : NO_PLAYER,
    changeMapsAction: actions.changeMapsAction,
    leaveLobbyAction,
    playAgainAction: actions.playAgainAction,
    setReadyAction: actions.setReadyAction,
    startMatchAction: actions.startMatchAction,
    submitGuess: game.submitGuess,
    showStandings: game.showStandings,
  }
}
