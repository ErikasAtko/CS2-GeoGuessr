import { useState } from 'react'
import LobbyEntry from './LobbyEntry'
import LobbyRoom from './LobbyRoom'
import type { LobbyDto } from './types'

interface Props {
  lobby: LobbyDto | null
  isHost: boolean
  startingMatch: boolean
  error: string | null
  onCreateLobby: (mapCode: string | null, roundCount: number) => void
  onJoinLobby: (joinCode: string) => void
  onStartMatch: () => void
}

export default function LobbyScreen({
  lobby,
  isHost,
  startingMatch,
  error,
  onCreateLobby,
  onJoinLobby,
  onStartMatch,
}: Props) {
  // Kept here rather than in LobbyEntry, so a player who drops out of the lobby finds the code still typed in.
  const [joinCode, setJoinCode] = useState('')

  if (!lobby) {
    return (
      <LobbyEntry
        joinCode={joinCode}
        error={error}
        onJoinCodeChange={setJoinCode}
        onCreateLobby={onCreateLobby}
        onJoinLobby={onJoinLobby}
      />
    )
  }

  return (
    <LobbyRoom lobby={lobby} isHost={isHost} startingMatch={startingMatch} error={error} onStartMatch={onStartMatch} />
  )
}
