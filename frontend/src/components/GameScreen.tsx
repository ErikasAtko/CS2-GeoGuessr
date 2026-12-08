import { useState } from 'react'
import { assetUrl } from '../api'
import type { GuessPoint, RoundDto } from '../types'
import Button from './Button'
import MinimapGuesser from './MinimapGuesser'
import Panel from './Panel'
import ZoomableScreenshot from './ZoomableScreenshot'

interface Props {
  round: RoundDto
  onGuess: (point: GuessPoint) => void
}

export default function GameScreen({ round, onGuess }: Props) {
  const [pending, setPending] = useState<GuessPoint | null>(null)

  return (
    <main className="round-screen">
      <ZoomableScreenshot imageUrl={assetUrl(round.imageUrl)} />
      <div className="round-guess">
        <Panel className="radar-panel">
          <MinimapGuesser
            minimapUrl={assetUrl(round.minimapUrl)}
            guess={pending ?? undefined}
            crosshair
            onGuess={setPending}
          />
        </Panel>
        <Button className="guess-button" disabled={!pending} onClick={() => pending && onGuess(pending)}>
          Guess
        </Button>
      </div>
    </main>
  )
}
