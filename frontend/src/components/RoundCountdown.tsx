import { useCountdown } from '../hooks/useCountdown'
import RoundTimer from './RoundTimer'

interface Props {
  deadline: Date | null
  totalSeconds: number
  warnAt: number
  onExpire?: () => void
}

export default function RoundCountdown({ deadline, totalSeconds, warnAt, onExpire }: Props) {
  const secondsLeft = useCountdown(deadline, onExpire)

  return (
    <RoundTimer
      secondsLeft={Math.min(secondsLeft ?? totalSeconds, totalSeconds)}
      totalSeconds={totalSeconds}
      warnAt={warnAt}
    />
  )
}
