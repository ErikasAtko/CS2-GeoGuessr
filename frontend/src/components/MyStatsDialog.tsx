import { usePlayerStats } from '../hooks/usePlayerStats'
import Button from './Button'
import StatsDialog from './StatsDialog'

interface Props {
  nickname: string
  token: string
  onLogIn: () => void
  onCreateAccount: () => void
  onClose: () => void
}

/** The player's own stats, opened from the header. A guest is offered an account, which keeps them. */
export default function MyStatsDialog({ nickname, token, onLogIn, onCreateAccount, onClose }: Props) {
  const state = usePlayerStats({ token })

  return (
    <StatsDialog
      nickname={nickname}
      state={state}
      guestNote={
        <div className="player-stats-empty">
          <h3>Stats are kept for accounts</h3>
          <p>Log in or create an account, and your finished multiplayer matches start counting.</p>
          <div className="player-stats-actions">
            <Button onClick={onLogIn}>Log in</Button>
            <Button variant="secondary" onClick={onCreateAccount}>
              Create account
            </Button>
          </div>
        </div>
      }
      onClose={onClose}
    />
  )
}
