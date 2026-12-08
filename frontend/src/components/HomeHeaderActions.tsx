import { useState } from 'react'
import HowToPlayDialog from './HowToPlayDialog'

interface Props {
  hasLastMatch: boolean
  nickname: string | null
  onOpenLastMatch: () => void
}

function initialsOf(nickname: string) {
  const words = nickname.trim().split(/\s+/)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : nickname.trim().slice(0, 2)
  return letters.toUpperCase()
}

export default function HomeHeaderActions({ hasLastMatch, nickname, onOpenLastMatch }: Props) {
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
      {showHelp && <HowToPlayDialog onClose={() => setShowHelp(false)} />}
    </>
  )
}
