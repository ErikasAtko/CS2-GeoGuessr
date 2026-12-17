import type { MouseEvent } from 'react'
import type { GuessPoint } from '../types'

export interface ExtraGuess extends GuessPoint {
  color: string
  label: string
}

interface Props {
  minimapUrl: string
  guess?: GuessPoint
  actual?: GuessPoint
  extraGuesses?: ExtraGuess[]
  crosshair?: boolean
  guessElsewhere?: boolean
  onGuess?: (point: GuessPoint) => void
}

export default function MinimapGuesser({
  minimapUrl,
  guess: placedGuess,
  actual,
  extraGuesses,
  crosshair = false,
  guessElsewhere = false,
  onGuess,
}: Props) {
  const guess = guessElsewhere ? undefined : placedGuess

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onGuess) return
    const rect = event.currentTarget.getBoundingClientRect()
    onGuess({
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    })
  }

  return (
    <div className={`minimap${onGuess ? ' minimap-clickable' : ''}`} onClick={handleClick}>
      <img src={minimapUrl} alt="Minimap" draggable={false} />
      {actual && extraGuesses && extraGuesses.length > 0 && (
        <svg className="guess-line" viewBox="0 0 100 100" aria-hidden="true">
          {extraGuesses.map((g, i) => (
            <line
              key={i}
              x1={g.x * 100}
              y1={g.y * 100}
              x2={actual.x * 100}
              y2={actual.y * 100}
              style={{ stroke: g.color }}
            />
          ))}
        </svg>
      )}
      {extraGuesses?.map((g, i) => (
        <div
          key={i}
          className="pin pin-extra"
          title={g.label}
          style={{ left: `${g.x * 100}%`, top: `${g.y * 100}%`, background: g.color }}
        />
      ))}
      {guess && actual && (
        <svg className="guess-line" viewBox="0 0 100 100" aria-hidden="true">
          <line x1={guess.x * 100} y1={guess.y * 100} x2={actual.x * 100} y2={actual.y * 100} />
        </svg>
      )}
      {guess && !crosshair && (
        <div className="pin pin-guess" style={{ left: `${guess.x * 100}%`, top: `${guess.y * 100}%` }} />
      )}
      {guess && crosshair && (
        <svg
          className="pin-crosshair"
          viewBox="0 0 36 36"
          aria-hidden="true"
          style={{ left: `${guess.x * 100}%`, top: `${guess.y * 100}%` }}
        >
          <circle cx="18" cy="18" r="10" />
          <path d="M18 1v11M18 24v11M1 18h11M24 18h11" />
          <circle className="pin-crosshair-dot" cx="18" cy="18" r="2" />
        </svg>
      )}
      {placedGuess && guessElsewhere && (
        <span
          className="pin-ghost"
          aria-hidden="true"
          style={{ left: `${placedGuess.x * 100}%`, top: `${placedGuess.y * 100}%` }}
        />
      )}
      {actual && <div className="pin pin-actual" style={{ left: `${actual.x * 100}%`, top: `${actual.y * 100}%` }} />}
    </div>
  )
}
