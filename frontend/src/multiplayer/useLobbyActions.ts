import { useState } from 'react'
import { errorText } from '../failure'
import { changeLobbyMaps, leaveLobby, reopenLobby, setReady, startMatch } from './api'
import type { PlayerIdentity } from './useGuestIdentity'
import type { LobbyDto } from './types'

/** The buttons in the lobby: leave, ready, change maps and start, and the host's rematch after the match. */
export function useLobbyActions(
  identity: PlayerIdentity | null,
  lobby: LobbyDto | null,
  setLobby: (lobby: LobbyDto) => void,
  setError: (message: string | null) => void,
) {
  const [startingMatch, setStartingMatch] = useState(false)
  const [settingReady, setSettingReady] = useState(false)
  const [reopening, setReopening] = useState(false)

  // If the request fails the player is still in the lobby: joining with its code resumes it, and creating a lobby
  // or joining another leaves it first.
  const leaveLobbyAction = async () => {
    if (!identity || !lobby) return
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

  const matchStarted = () => setStartingMatch(false)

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

  const playAgainAction = () => {
    if (!identity || !lobby || reopening) return
    setReopening(true)
    setError(null)
    reopenLobby(identity.token, lobby.joinCode)
      .then(setLobby)
      .catch((e) => setError(errorText('start a rematch', e)))
      .finally(() => setReopening(false))
  }

  return {
    startingMatch,
    reopening,
    settingReady,
    leaveLobbyAction,
    startMatchAction,
    matchStarted,
    setReadyAction,
    changeMapsAction,
    playAgainAction,
  }
}
