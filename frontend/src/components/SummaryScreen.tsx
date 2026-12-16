import { useState } from 'react'
import homeBackground from '../assets/design/backgrounds/home.jpg'
import { formatNumber } from '../format'
import { catalogMapOf } from '../mapCatalog'
import { joinMapNames, SEPARATOR } from '../mapPickSummary'
import type { GameSummaryDto } from '../types'
import Button from './Button'
import Panel from './Panel'
import RoundCard from './RoundCard'
import StatTile from './StatTile'
import SummaryMap from './SummaryMap'

interface Props {
  summary: GameSummaryDto
  mapCodes: string[]
  mapNameOf: (mapCode: string) => string
  onPlayAgain: () => void
  onChangeMap: () => void
}

function backgroundOf(mapCodes: string[]) {
  const map = mapCodes.length === 1 ? catalogMapOf(mapCodes[0]) : undefined
  return map?.background ?? map?.keyArt ?? homeBackground
}

export default function SummaryScreen({ summary, mapCodes, mapNameOf, onPlayAgain, onChangeMap }: Props) {
  const [highlightedRound, setHighlightedRound] = useState<number | null>(null)

  const { totalScore, maxPossibleScore, averageScore, rounds } = summary
  const bestScore = Math.max(...rounds.map((round) => round.score))
  const distances = rounds.flatMap((round) => (round.distanceUnits === null ? [] : [round.distanceUnits]))
  const closest = distances.length > 0 ? `${formatNumber(Math.min(...distances))} units` : '–'
  const hasSeveralMaps = new Set(rounds.map((round) => round.mapCode)).size > 1
  const label = ['Game over', joinMapNames(mapCodes.map(mapNameOf)), `${rounds.length} rounds`].join(SEPARATOR)

  return (
    <main className="game-summary">
      <img className="game-summary-backdrop" src={backgroundOf(mapCodes)} alt="" />

      <div className="game-summary-top">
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
              <StatTile label="Closest" value={closest} />
            </Panel>
          </div>
          <div className="game-summary-actions">
            <Button onClick={onPlayAgain}>Play again</Button>
            <Button variant="secondary" onClick={onChangeMap}>
              Change map
            </Button>
          </div>
        </div>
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
