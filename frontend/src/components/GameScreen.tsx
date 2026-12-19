import { useState } from 'react'
import { ROUND_SECONDS, WARN_SECONDS } from '../roundTime'
import type { FloorPin, RoundDto } from '../types'
import RoundCountdown from './RoundCountdown'
import RoundLayout from './RoundLayout'

interface Props {
  round: RoundDto
  onGuess: (pin: FloorPin | null) => void
}

export default function GameScreen({ round, onGuess }: Props) {
  const [pending, setPending] = useState<FloorPin | null>(null)
  const [deadline, setDeadline] = useState<Date | null>(null)

  const startClock = () => setDeadline((current) => current ?? new Date(Date.now() + ROUND_SECONDS * 1000))

  return (
    <RoundLayout
      round={round}
      pin={pending}
      onPin={setPending}
      onGuess={() => pending && onGuess(pending)}
      onPhotoSettled={startClock}
      photoOverlay={
        <RoundCountdown
          deadline={deadline}
          totalSeconds={ROUND_SECONDS}
          warnAt={WARN_SECONDS}
          onExpire={() => onGuess(pending)}
        />
      }
    />
  )
}
