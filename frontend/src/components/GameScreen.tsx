import { useState } from 'react'
import { assetUrl } from '../api'
import type { GuessPoint, RoundDto } from '../types'
import Button from './Button'
import MinimapGuesser from './MinimapGuesser'
import Panel from './Panel'
import RoundCountdown from './RoundCountdown'
import ZoomableScreenshot from './ZoomableScreenshot'

const ROUND_SECONDS = 60
const WARN_SECONDS = 10

interface Props {
  round: RoundDto
  onGuess: (point: GuessPoint | null) => void
}

export default function GameScreen({ round, onGuess }: Props) {
  const [pending, setPending] = useState<GuessPoint | null>(null)
  const [deadline, setDeadline] = useState<Date | null>(null)

  const startClock = () => setDeadline((current) => current ?? new Date(Date.now() + ROUND_SECONDS * 1000))

  return (
    <main className="round-screen">
      <div className="round-photo">
        <ZoomableScreenshot imageUrl={assetUrl(round.imageUrl)} onLoad={startClock} onError={startClock} />
        <RoundCountdown
          deadline={deadline}
          totalSeconds={ROUND_SECONDS}
          warnAt={WARN_SECONDS}
          onExpire={() => onGuess(pending)}
        />
      </div>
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
