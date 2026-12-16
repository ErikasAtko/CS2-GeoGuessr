import { useState } from 'react'
import { assetUrl } from '../api'
import type { GuessPoint } from '../types'
import MinimapGuesser from '../components/MinimapGuesser'
import type { MatchRoundDto } from './types'

interface Props {
  round: MatchRoundDto
  totalRounds: number
  submitted: boolean
  error: string | null
  onSubmit: (point: GuessPoint) => void
}

export default function MultiplayerGameScreen({ round, totalRounds, submitted, error, onSubmit }: Props) {
  const [pending, setPending] = useState<GuessPoint | null>(null)

  return (
    <div className="screen game-screen">
      <div className="game-progress">
        Round {round.roundNumber} / {totalRounds}
      </div>
      <div className="minimap-panel">
        <MinimapGuesser
          minimapUrl={assetUrl(round.minimapUrl)}
          guess={pending ?? undefined}
          onGuess={submitted ? undefined : setPending}
        />
        {submitted ? (
          <p>Waiting for other players to guess...</p>
        ) : (
          <button disabled={!pending} onClick={() => pending && onSubmit(pending)}>
            Guess
          </button>
        )}
        {error && <p className="error-text">{error}</p>}
      </div>
      <img className="screenshot" src={assetUrl(round.imageUrl)} alt="Guess the location" />
    </div>
  )
}
