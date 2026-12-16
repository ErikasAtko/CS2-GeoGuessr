import { useState } from 'react'
import { assetUrl } from '../api'
import { floorsOf } from '../mapCatalog'
import type { FloorPin, RoundDto } from '../types'
import Button from './Button'
import FloorRadar from './FloorRadar'
import RoundCountdown from './RoundCountdown'
import ZoomableScreenshot from './ZoomableScreenshot'

const ROUND_SECONDS = 60
const WARN_SECONDS = 10

interface Props {
  round: RoundDto
  onGuess: (pin: FloorPin | null) => void
}

export default function GameScreen({ round, onGuess }: Props) {
  const [pending, setPending] = useState<FloorPin | null>(null)
  const [deadline, setDeadline] = useState<Date | null>(null)

  const floors = floorsOf(round.mapCode, round.minimapUrl).map((floor) => ({
    ...floor,
    minimapUrl: assetUrl(floor.minimapUrl),
  }))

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
        <FloorRadar floors={floors} pin={pending} onPin={setPending} crosshair />
        <Button className="guess-button" disabled={!pending} onClick={() => pending && onGuess(pending)}>
          Guess
        </Button>
      </div>
    </main>
  )
}
