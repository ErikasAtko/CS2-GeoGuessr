import { useEffect, useRef } from 'react'
import type { HubConnection } from '@microsoft/signalr'
import { errorText } from '../failure'
import { createConnection, joinLobbyGroup } from './connection'
import type { LobbyDto, PlayerGuessedDto, PlayerStandingDto, RoundCompletedDto, StartMatchResultDto } from './types'

/** What the lobby's live connection reports. */
export interface LobbyEvents {
  onLobbyUpdated: (dto: LobbyDto) => void
  onMatchStarted: (dto: StartMatchResultDto) => void
  onPlayerGuessed: (dto: PlayerGuessedDto) => void
  onRoundCompleted: (dto: RoundCompletedDto) => void
  onMatchFinished: (dto: PlayerStandingDto[]) => void
  onReconnected: () => void
  onError: (message: string) => void
}

/** The live connection to one lobby, open while there is a lobby; stop() ends it early. */
export function useLobbyConnection(lobbyId: number | null, token: string | null, events: LobbyEvents) {
  const connectionRef = useRef<HubConnection | null>(null)
  // The connection outlives renders, so its handlers always call the newest callbacks.
  const latest = useRef(events)
  useEffect(() => {
    latest.current = events
  })

  useEffect(() => {
    if (lobbyId === null || token === null) return

    // React StrictMode mounts, cleans up and mounts again in dev. Stopping the first connection
    // aborts its in-flight start(), and that rejection must not show up as an error on screen.
    let cancelled = false
    const connection = createConnection()
    connectionRef.current = connection

    connection.on('LobbyUpdated', (dto: LobbyDto) => latest.current.onLobbyUpdated(dto))
    connection.on('MatchStarted', (dto: StartMatchResultDto) => latest.current.onMatchStarted(dto))
    connection.on('PlayerGuessed', (dto: PlayerGuessedDto) => latest.current.onPlayerGuessed(dto))
    connection.on('RoundCompleted', (dto: RoundCompletedDto) => latest.current.onRoundCompleted(dto))
    connection.on('MatchFinished', (dto: PlayerStandingDto[]) => latest.current.onMatchFinished(dto))

    joinLobbyGroup(connection, lobbyId, token, () => latest.current.onReconnected()).catch((e) => {
      if (!cancelled) latest.current.onError(errorText('connect to the lobby', e))
    })

    return () => {
      cancelled = true
      connection.stop()
    }
    // Only (re)connect when the lobby itself changes, not on every member-list update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lobbyId])

  return { stop: () => connectionRef.current?.stop() }
}
