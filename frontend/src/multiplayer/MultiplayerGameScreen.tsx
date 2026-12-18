import { useState } from 'react'
import GuessedFirstPill from '../components/GuessedFirstPill'
import RoundLayout from '../components/RoundLayout'
import ScoreboardTable, { type ScoreboardColumn } from '../components/ScoreboardTable'
import TickIcon from '../components/TickIcon'
import { playerColor } from '../playerColors'
import type { FloorPin, GuessPoint } from '../types'
import type { LobbyMemberDto, MatchRoundDto, PlayerStandingDto } from './types'

interface Props {
  round: MatchRoundDto
  standings: PlayerStandingDto[]
  members: LobbyMemberDto[]
  playerId: number | null
  guessedPlayerIds: number[]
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
  submitted,
  error,
  onSubmit,
}: Props) {
  const [pending, setPending] = useState<FloorPin | null>(null)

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
      locked={submitted}
      onGuess={() => pending && onSubmit(pending)}
      guessLabel={submitted ? 'Guess locked' : 'Guess'}
      photoOverlay={
        first && <GuessedFirstPill name={first.name} color={first.color} isYou={first.playerId === playerId} />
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
