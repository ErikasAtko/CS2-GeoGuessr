import PlayerAvatar from '../components/PlayerAvatar'
import { playerColor } from '../playerColors'
import type { LobbyMemberDto } from './types'

interface Props {
  members: LobbyMemberDto[]
  playerId: number | null
  maxPlayers: number
  inviteCopied: boolean
  onInvite: () => void
}

export default function PlayerDock({ members, playerId, maxPlayers, inviteCopied, onInvite }: Props) {
  return (
    <ul className="player-dock" aria-label="Players">
      {members.map((m) => {
        const ready = m.isHost || m.isReady
        return (
          <li key={m.playerId} className="player-seat">
            <PlayerAvatar name={m.nickname} color={playerColor(m.playerId, members)} />
            <span className="player-seat-name">
              {m.isHost && (
                <svg className="player-seat-crown" viewBox="0 0 24 24" role="img" aria-label="Host">
                  <path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5L3 7z" />
                </svg>
              )}
              {m.nickname}
              {m.playerId === playerId && <span className="player-seat-you"> (you)</span>}
            </span>
            <span className={ready ? 'player-seat-status player-seat-ready' : 'player-seat-status'}>
              {ready ? 'Ready' : 'Not ready'}
            </span>
          </li>
        )
      })}
      {members.length < maxPlayers && (
        <li className="player-seat">
          <button type="button" className="player-seat-invite" aria-label="Invite" onClick={onInvite}>
            +
          </button>
          <span className="player-seat-status player-seat-invite-label">{inviteCopied ? 'Copied' : 'Invite'}</span>
        </li>
      )}
    </ul>
  )
}
