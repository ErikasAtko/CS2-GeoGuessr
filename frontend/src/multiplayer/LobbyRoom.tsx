import PlayerAvatar from '../components/PlayerAvatar'
import { playerColor } from '../playerColors'
import type { LobbyDto } from './types'

interface Props {
  lobby: LobbyDto
  isHost: boolean
  startingMatch: boolean
  error: string | null
  onStartMatch: () => void
}

/** The lobby the player is in, until the host starts the match. */
export default function LobbyRoom({ lobby, isHost, startingMatch, error, onStartMatch }: Props) {
  return (
    <div className="screen lobby-screen">
      <h1>Lobby {lobby.joinCode}</h1>
      <p>Share this code with friends so they can join.</p>
      <ul className="member-list">
        {lobby.members.map((m) => (
          <li key={m.playerId}>
            <PlayerAvatar name={m.nickname} color={playerColor(m.playerId, lobby.members)} />
            {m.nickname} {m.isHost && '(host)'}
          </li>
        ))}
      </ul>
      <p>
        {lobby.members.length} / {lobby.maxPlayers} players · {lobby.roundCount} rounds
      </p>
      {isHost ? (
        <button onClick={onStartMatch} disabled={startingMatch}>
          {startingMatch ? 'Starting...' : 'Start match'}
        </button>
      ) : (
        <p>Waiting for the host to start the match...</p>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  )
}
