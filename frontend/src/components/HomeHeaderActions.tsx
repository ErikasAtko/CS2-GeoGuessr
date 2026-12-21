import { useState } from 'react'
import { initialsOf } from '../format'
import HowToPlayDialog from './HowToPlayDialog'
import MyStatsDialog from './MyStatsDialog'

interface Props {
  hasLastMatch: boolean
  player: { nickname: string; token: string } | null
  loggedIn: boolean
  onOpenLastMatch: () => void
  onLogIn: () => void
  onCreateAccount: () => void
  onLogOut: () => void
}

export default function HomeHeaderActions({
  hasLastMatch,
  player,
  loggedIn,
  onOpenLastMatch,
  onLogIn,
  onCreateAccount,
  onLogOut,
}: Props) {
  const [showHelp, setShowHelp] = useState(false)
  const [showStats, setShowStats] = useState(false)

  return (
    <>
      <button className="header-pill" disabled={!hasLastMatch} onClick={onOpenLastMatch}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
          <path d="M12 7v5l3 2" />
        </svg>
        <span className="header-label">Last match</span>
      </button>
      <button className="header-round" aria-label="How to play" onClick={() => setShowHelp(true)}>
        ?
      </button>
      {player && (
        <button type="button" className="profile-chip" onClick={() => setShowStats(true)}>
          <span className="profile-chip-initials">{initialsOf(player.nickname)}</span>
          <span className="header-label">{player.nickname}</span>
        </button>
      )}
      {loggedIn ? (
        <button className="header-pill" onClick={onLogOut}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 4H5v16h5" />
            <path d="M15 8l4 4-4 4" />
            <path d="M19 12H10" />
          </svg>
          <span className="header-label">Log out</span>
        </button>
      ) : (
        <button className="header-pill" onClick={onLogIn}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c1-4 4-6 8-6s7 2 8 6" />
          </svg>
          <span className="header-label">Log in</span>
        </button>
      )}
      {showHelp && <HowToPlayDialog onClose={() => setShowHelp(false)} />}
      {showStats && player && (
        <MyStatsDialog
          nickname={player.nickname}
          token={player.token}
          onLogIn={() => {
            setShowStats(false)
            onLogIn()
          }}
          onCreateAccount={() => {
            setShowStats(false)
            onCreateAccount()
          }}
          onClose={() => setShowStats(false)}
        />
      )}
    </>
  )
}
