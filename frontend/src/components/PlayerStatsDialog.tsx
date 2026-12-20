import { usePlayerStats } from '../hooks/usePlayerStats'
import StatsDialog from './StatsDialog'

interface Props {
  nickname: string
  playerId: number
  color: string
  onClose: () => void
}

/** Another player's stats, opened from the lobby. */
export default function PlayerStatsDialog({ nickname, playerId, color, onClose }: Props) {
  const state = usePlayerStats({ playerId })

  return (
    <StatsDialog
      nickname={nickname}
      color={color}
      state={state}
      guestNote={<p className="player-stats-empty">Stats aren't tracked for guests.</p>}
      onClose={onClose}
    />
  )
}
