import ResultScreen from '../components/ResultScreen'
import ScoreboardTable, { type ScoreboardColumn, type ScoreboardRow } from '../components/ScoreboardTable'
import { formatNumber } from '../format'
import { playerColor } from '../playerColors'
import { placesMoved } from '../ranks'
import type { LobbyMemberDto, MatchRoundDto, RoundCompletedDto } from './types'

// The tier the server gives a round without a guess.
const NO_GUESS_TIER = 'Miss'

interface Props {
  round: MatchRoundDto
  result: RoundCompletedDto
  totalRounds: number
  playerId: number | null
  members: LobbyMemberDto[]
  error: string | null
  /** True once the final standings have arrived, which unlocks leaving the last round's results. */
  standingsReady: boolean
  autoAdvanceSeconds: number | null
  onShowStandings: () => void
  onQuit: () => void
}

function nextLabel(hasNextRound: boolean, autoAdvanceSeconds: number | null, standingsReady: boolean) {
  if (hasNextRound) return autoAdvanceSeconds === null ? 'Next round' : `Next round in ${autoAdvanceSeconds}`
  return standingsReady ? 'See standings' : 'Finishing match...'
}

function RankMove({ places }: { places: number }) {
  if (places === 0) return null
  const up = places > 0
  return (
    <span
      className={up ? 'rank-move rank-move-up' : 'rank-move rank-move-down'}
      aria-label={`${up ? 'Up' : 'Down'} ${Math.abs(places)}`}
    >
      {up ? '▲' : '▼'}
      {Math.abs(places)}
    </span>
  )
}

export default function MultiplayerRoundResult({
  round,
  result,
  totalRounds,
  playerId,
  members,
  error,
  standingsReady,
  autoAdvanceSeconds,
  onShowStandings,
  onQuit,
}: Props) {
  const colorOf = (id: number) => playerColor(id, members)
  const roundScoreOf = (id: number) => result.results.find((r) => r.playerId === id)?.score ?? 0
  const yours = result.results.find((r) => r.playerId === playerId) ?? null
  const yourTotal = result.standings.find((s) => s.playerId === playerId)?.totalScore ?? 0

  const rows: ScoreboardRow[] = [...result.standings]
    .sort((a, b) => b.totalScore - a.totalScore)
    .map((s) => ({ playerId: s.playerId, name: s.nickname, color: colorOf(s.playerId), score: s.totalScore }))
  const moved = placesMoved(
    rows.map((row) => ({ playerId: row.playerId, total: row.score, roundScore: roundScoreOf(row.playerId) })),
  )

  const roundColumn: ScoreboardColumn = {
    header: '+Round',
    className: 'round-gain-cell',
    cell: (row) => {
      const score = roundScoreOf(row.playerId)
      return <span className={score > 0 ? 'round-gain' : 'round-gain round-gain-none'}>+{formatNumber(score)}</span>
    },
  }

  return (
    <ResultScreen
      round={round}
      guess={yours && { x: yours.x, y: yours.y }}
      guessColor={playerId === null ? undefined : colorOf(playerId)}
      otherGuesses={result.results
        .filter((r) => r.playerId !== playerId)
        .map((r) => ({ x: r.x, y: r.y, color: colorOf(r.playerId), label: r.nickname }))}
      result={{
        actualX: result.actualX,
        actualY: result.actualY,
        distanceUnits: yours?.distanceUnits ?? null,
        score: yours?.score ?? 0,
        maxScore: result.maxScore,
        tier: yours?.tier ?? NO_GUESS_TIER,
      }}
      roundNumber={result.roundNumber}
      totalRounds={totalRounds}
      totalScore={yourTotal}
      nextLabel={nextLabel(!!result.nextRound, autoAdvanceSeconds, standingsReady)}
      nextDisabled={!!result.nextRound || !standingsReady}
      leaderboard={
        <>
          <ScoreboardTable
            rows={rows}
            playerId={playerId}
            columns={[roundColumn]}
            afterName={(row) => <RankMove places={moved.get(row.playerId) ?? 0} />}
          />
          {error && <p className="error-text">{error}</p>}
        </>
      }
      onNext={onShowStandings}
      onQuit={onQuit}
    />
  )
}
