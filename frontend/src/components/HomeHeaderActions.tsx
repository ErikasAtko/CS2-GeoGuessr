import { useState } from 'react'
import HowToPlayDialog from './HowToPlayDialog'

interface Props {
  hasLastMatch: boolean
  nickname: string | null
  loggedIn: boolean
  onOpenLastMatch: () => void
  onLogIn: () => void
  onLogOut: () => void
}

function initialsOf(nickname: string) {
  const words = nickname.trim().split(/\s+/)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : nickname.trim().slice(0, 2)
  return letters.toUpperCase()
}

export default function HomeHeaderActions({
  hasLastMatch,
  nickname,
  loggedIn,
  onOpenLastMatch,
  onLogIn,
  onLogOut,
}: Props) {
  const [showHelp, setShowHelp] = useState(false)

  return (
    <>
      <button className="header-pill" disabled={!hasLastMatch} onClick={onOpenLastMatch}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
          <path d="M12 7v5l3 2" />
        </svg>
        Last match
      </button>
      <button className="header-round" aria-label="How to play" onClick={() => setShowHelp(true)}>
        ?
      </button>
      {nickname && (
        <span className="profile-chip">
          <span className="profile-chip-initials">{initialsOf(nickname)}</span>
          {nickname}
        </span>
      )}
      {loggedIn ? (
        <button className="header-pill" onClick={onLogOut}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 4H5v16h5" />
            <path d="M15 8l4 4-4 4" />
            <path d="M19 12H10" />
          </svg>
          Log out
        </button>
      ) : (
        <button className="header-pill" onClick={onLogIn}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c1-4 4-6 8-6s7 2 8 6" />
          </svg>
          Log in
        </button>
      )}
      {showHelp && <HowToPlayDialog onClose={() => setShowHelp(false)} />}
    </>
  )
}
