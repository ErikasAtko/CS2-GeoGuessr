import { useState } from 'react'
import GuessedFirstPill from '../components/GuessedFirstPill'
import RoundCountdown from '../components/RoundCountdown'
import RoundLayout from '../components/RoundLayout'
import ScoreboardTable, { type ScoreboardColumn } from '../components/ScoreboardTable'
import TickIcon from '../components/TickIcon'
import { playerColor } from '../playerColors'
import type { FloorPin, GuessPoint } from '../types'
import type { LobbyMemberDto, MatchRoundDto, PlayerStandingDto } from './types'

// The longest a round runs (MatchOptions.RoundDuration on the server); the timer line is measured against it.
const ROUND_SECONDS = 60
const WARN_SECONDS = 10

interface Props {
  round: MatchRoundDto
  standings: PlayerStandingDto[]
  members: LobbyMemberDto[]
  playerId: number | null
  guessedPlayerIds: number[]
  /** When the server ends the round, or null for a round without a time limit. */
  deadline: Date | null
  submitted: boolean
  error: string | null
  onSubmit: (point: GuessPoint) => void
}

export default function MultiplayerGameScreen({
  round,
  standings,
  members,
  playerId,
  guessedPlayerIds,
  deadline,
  submitted,
  error,
  onSubmit,
}: Props) {
  const [pending, setPending] = useState<FloorPin | null>(null)
  const [timeUp, setTimeUp] = useState(false)

  // A pin that was placed but not sent counts as the guess; the server still takes it for a moment after the
  // deadline. Without one there is nothing to send, and the round closes with no guess from this player.
  const expire = () => {
    setTimeUp(true)
    if (pending && !submitted) onSubmit(pending)
  }

  const rows = standings.map((s) => ({
    playerId: s.playerId,
    name: s.nickname,
    color: playerColor(s.playerId, members),
    score: s.totalScore,
  }))
  const first = rows.find((row) => row.playerId === guessedPlayerIds[0])

  const status: ScoreboardColumn = {
    header: `${guessedPlayerIds.length}/${rows.length} guessed`,
    cell: (row) => {
      const guessed = guessedPlayerIds.includes(row.playerId)
      return (
        <span className={guessed ? 'guess-status guess-status-done' : 'guess-status'}>
          {guessed ? <TickIcon /> : <span className="guess-status-waiting" aria-hidden="true" />}
          {guessed ? 'Guessed' : 'Guessing...'}
        </span>
      )
    },
  }

  return (
    <RoundLayout
      round={round}
      pin={pending}
      onPin={setPending}
      locked={submitted || timeUp}
      onGuess={() => pending && onSubmit(pending)}
      guessLabel={submitted ? 'Guess locked' : timeUp ? "Time's up" : 'Guess'}
      photoOverlay={
        <>
          {deadline && (
            <RoundCountdown deadline={deadline} totalSeconds={ROUND_SECONDS} warnAt={WARN_SECONDS} onExpire={expire} />
          )}
          {first && <GuessedFirstPill name={first.name} color={first.color} isYou={first.playerId === playerId} />}
        </>
      }
      belowPhoto={
        <>
          <ScoreboardTable rows={rows} playerId={playerId} columns={[status]} />
          {error && <p className="error-text">{error}</p>}
        </>
      }
    />
  )
}
