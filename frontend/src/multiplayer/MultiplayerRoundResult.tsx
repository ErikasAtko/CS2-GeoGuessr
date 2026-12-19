import { useState } from 'react'
import ResultScreen from '../components/ResultScreen'
import ScoreboardTable, { type ScoreboardColumn, type ScoreboardRow } from '../components/ScoreboardTable'
import { formatNumber } from '../format'
import { useCountUp } from '../hooks/useCountUp'
import { cssTimeMs } from '../motion'
import { playerColor } from '../playerColors'
import { placesMoved, rowsMoved } from '../ranks'
import { NO_GUESS_TIER } from './matchSummary'
import type { LobbyMemberDto, MatchRoundDto, RoundCompletedDto } from './types'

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

const ROUND_GAIN_COUNT_MS = 900
/** Holds the count-up and the row slide until the screen is shown; the CSS uses the same variable for the slide. */
const ROUND_RESULT_DELAY = '--round-result-delay'

function RoundGain({ score, delayMs }: { score: number; delayMs: number }) {
  const shown = useCountUp(score, ROUND_GAIN_COUNT_MS, delayMs)
  return <span className={score > 0 ? 'round-gain' : 'round-gain round-gain-none'}>+{formatNumber(shown)}</span>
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
  const [delayMs] = useState(() => cssTimeMs(ROUND_RESULT_DELAY))
  const colorOf = (id: number) => playerColor(id, members)
  const roundScoreOf = (id: number) => result.results.find((r) => r.playerId === id)?.score ?? 0
  const yours = result.results.find((r) => r.playerId === playerId) ?? null
  const yourTotal = result.standings.find((s) => s.playerId === playerId)?.totalScore ?? 0

  const bestFirst = [...result.standings].sort((a, b) => b.totalScore - a.totalScore)
  const totals = bestFirst.map((s) => ({
    playerId: s.playerId,
    total: s.totalScore,
    roundScore: roundScoreOf(s.playerId),
  }))
  const moved = placesMoved(totals)
  const slid = rowsMoved(totals)
  const rows: ScoreboardRow[] = bestFirst.map((s) => ({
    playerId: s.playerId,
    name: s.nickname,
    color: colorOf(s.playerId),
    score: s.totalScore,
    rowsMoved: slid.get(s.playerId),
  }))

  const roundColumn: ScoreboardColumn = {
    header: '+Round',
    className: 'round-gain-cell',
    cell: (row) => <RoundGain score={roundScoreOf(row.playerId)} delayMs={delayMs} />,
  }

  return (
    <ResultScreen
      round={round}
      guess={yours && { x: yours.x, y: yours.y, floor: yours.floor }}
      guessColor={playerId === null ? undefined : colorOf(playerId)}
      otherGuesses={result.results
        .filter((r) => r.playerId !== playerId)
        .map((r) => ({ x: r.x, y: r.y, floor: r.floor, color: colorOf(r.playerId), label: r.nickname }))}
      result={{
        actualX: result.actualX,
        actualY: result.actualY,
        actualFloor: result.actualFloor,
        guessFloor: yours?.floor ?? null,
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
