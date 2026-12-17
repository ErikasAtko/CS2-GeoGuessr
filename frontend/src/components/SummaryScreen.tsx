import { useState, type CSSProperties, type ReactNode } from 'react'
import { formatNumber } from '../format'
import { backgroundOf } from '../mapCatalog'
import { joinMapNames, SEPARATOR } from '../mapPickSummary'
import type { GameSummaryDto } from '../types'
import Button from './Button'
import Panel from './Panel'
import RoundCard from './RoundCard'
import StatTile from './StatTile'
import SummaryMap from './SummaryMap'

interface StatOverride {
  label: string
  value: ReactNode
}

type Actions = { onPlayAgain: () => void; onChangeMap: () => void; actions?: never } | { actions: ReactNode }

type Props = Actions & {
  summary: GameSummaryDto
  mapCodes: string[]
  mapNameOf: (mapCode: string) => string
  label?: ReactNode
  thirdStat?: StatOverride
  leaderboard?: ReactNode
  guessColor?: string
}

function defaultActions(props: Actions) {
  if ('onPlayAgain' in props)
    return (
      <>
        <Button onClick={props.onPlayAgain}>Play again</Button>
        <Button variant="secondary" onClick={props.onChangeMap}>
          Change map
        </Button>
      </>
    )
  return props.actions
}

export default function SummaryScreen(props: Props) {
  const { summary, mapCodes, mapNameOf, label: labelOverride, thirdStat, leaderboard, guessColor } = props
  const [highlightedRound, setHighlightedRound] = useState<number | null>(null)

  const { totalScore, maxPossibleScore, averageScore, rounds } = summary
  const bestScore = Math.max(...rounds.map((round) => round.score))
  const distances = rounds.flatMap((round) => (round.distanceUnits === null ? [] : [round.distanceUnits]))
  const closest = distances.length > 0 ? `${formatNumber(Math.min(...distances))} units` : '–'
  const hasSeveralMaps = new Set(rounds.map((round) => round.mapCode)).size > 1
  const label =
    labelOverride ?? ['Game over', joinMapNames(mapCodes.map(mapNameOf)), `${rounds.length} rounds`].join(SEPARATOR)

  const style = guessColor ? ({ '--guess-color': guessColor } as CSSProperties) : undefined
  const third = thirdStat ?? { label: 'Closest', value: closest }

  return (
    <main className="game-summary" style={style}>
      <img className="game-summary-backdrop" src={backgroundOf(mapCodes)} alt="" />

      <div className={leaderboard ? 'game-summary-top game-summary-top-with-leaderboard' : 'game-summary-top'}>
        <div>
          <p className="game-summary-label">{label}</p>
          <h1 className="game-summary-score">
            {formatNumber(totalScore)} <span className="game-summary-max">/ {formatNumber(maxPossibleScore)}</span>
          </h1>
          <div className="score-bar">
            <div className="score-bar-fill" style={{ width: `${(totalScore / maxPossibleScore) * 100}%` }} />
          </div>
          <div className="game-summary-stats">
            <Panel>
              <StatTile label="Average" value={formatNumber(averageScore)} />
            </Panel>
            <Panel>
              <StatTile label="Best round" value={formatNumber(bestScore)} />
            </Panel>
            <Panel>
              <StatTile label={third.label} value={third.value} />
            </Panel>
          </div>
          <div className="game-summary-actions">{defaultActions(props)}</div>
        </div>
        {leaderboard}
        <SummaryMap rounds={rounds} mapNameOf={mapNameOf} highlightedRound={highlightedRound} />
      </div>

      <div className="game-summary-rounds-heading">
        <h2>Your rounds, best to worst</h2>
        <p>Hover a round to show it on the map</p>
      </div>
      <div className="game-summary-rounds">
        {rounds.map((round) => (
          <RoundCard
            key={round.roundNumber}
            round={round}
            mapName={hasSeveralMaps ? mapNameOf(round.mapCode) : undefined}
            onHighlight={setHighlightedRound}
          />
        ))}
      </div>
    </main>
  )
}
