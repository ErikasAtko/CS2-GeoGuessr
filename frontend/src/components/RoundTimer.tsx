import { formatClock } from '../format'

interface Props {
  secondsLeft: number
  totalSeconds: number
  warnAt: number
}

export default function RoundTimer({ secondsLeft, totalSeconds, warnAt }: Props) {
  const classes = ['round-timer', secondsLeft <= warnAt && 'round-timer-warning'].filter(Boolean).join(' ')

  return (
    <div className={classes} role="timer" aria-label="Time left">
      <div className="round-timer-line" style={{ width: `${(secondsLeft / totalSeconds) * 100}%` }} />
      <div className="round-timer-badge">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2.5" />
          <path d="M10 2h4" />
        </svg>
        {formatClock(secondsLeft)}
      </div>
    </div>
  )
}
