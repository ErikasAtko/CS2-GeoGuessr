import { useState } from 'react'
import RoundLayout from '../components/RoundLayout'
import ScoreboardTable from '../components/ScoreboardTable'
import { playerColor } from '../playerColors'
import type { FloorPin, GuessPoint } from '../types'
import type { LobbyMemberDto, MatchRoundDto, PlayerStandingDto } from './types'

interface Props {
  round: MatchRoundDto
  standings: PlayerStandingDto[]
  members: LobbyMemberDto[]
  playerId: number | null
  submitted: boolean
  error: string | null
  onSubmit: (point: GuessPoint) => void
}

export default function MultiplayerGameScreen({
  round,
  standings,
  members,
  playerId,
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

  return (
    <RoundLayout
      round={round}
      pin={pending}
      onPin={setPending}
      locked={submitted}
      onGuess={() => pending && onSubmit(pending)}
      guessLabel={submitted ? 'Guess locked' : 'Guess'}
      belowPhoto={
        <>
          <ScoreboardTable rows={rows} playerId={playerId} />
          {error && <p className="error-text">{error}</p>}
        </>
      }
    />
  )
}
