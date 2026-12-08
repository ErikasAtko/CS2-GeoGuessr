import { useState } from 'react'
import dust2Background from '../assets/design/backgrounds/dust2.jpg'
import homeBackground from '../assets/design/backgrounds/home.jpg'
import mirageBackground from '../assets/design/backgrounds/mirage.jpg'
import { formatNumber } from '../format'
import type { MapChoice } from '../mapChoice'
import type { GameSummaryDto } from '../types'
import Button from './Button'
import Panel from './Panel'
import RoundCard from './RoundCard'
import StatTile from './StatTile'
import SummaryMap from './SummaryMap'

interface Props {
  summary: GameSummaryDto
  mapChoice: MapChoice
  mapNameOf: (mapCode: string) => string
  onPlayAgain: () => void
  onChangeMap: () => void
}

const BACKGROUNDS = new Map([
  ['de_dust2', dust2Background],
  ['de_mirage', mirageBackground],
])

function choiceName(choice: MapChoice, mapNameOf: (mapCode: string) => string) {
  if (choice.kind === 'map') return mapNameOf(choice.code)
  return choice.kind === 'any' ? 'Any map' : ''
}

function backgroundOf(choice: MapChoice) {
  return (choice.kind === 'map' && BACKGROUNDS.get(choice.code)) || homeBackground
}

export default function SummaryScreen({ summary, mapChoice, mapNameOf, onPlayAgain, onChangeMap }: Props) {
  const [highlightedRound, setHighlightedRound] = useState<number | null>(null)

  const { totalScore, maxPossibleScore, averageScore, rounds } = summary
  const hasMap = rounds.every((round) => round.mapCode)
  const bestScore = Math.max(...rounds.map((round) => round.score))
  const closestDistance = Math.min(...rounds.map((round) => round.distanceUnits))
  const hasSeveralMaps = new Set(rounds.map((round) => round.mapCode)).size > 1
  const label = ['Game over', choiceName(mapChoice, mapNameOf), `${rounds.length} rounds`].filter(Boolean).join(' · ')

  return (
    <main className="game-summary">
      <img className="game-summary-backdrop" src={backgroundOf(mapChoice)} alt="" />

      <div className={hasMap ? 'game-summary-top' : 'game-summary-top game-summary-top-no-map'}>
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
              <StatTile label="Closest" value={`${formatNumber(closestDistance)} units`} />
            </Panel>
          </div>
          <div className="game-summary-actions">
            <Button onClick={onPlayAgain}>Play again</Button>
            <Button variant="secondary" onClick={onChangeMap}>
              Change map
            </Button>
          </div>
        </div>
        {hasMap && <SummaryMap rounds={rounds} mapNameOf={mapNameOf} highlightedRound={highlightedRound} />}
      </div>

      <div className="game-summary-rounds-heading">
        <h2>Your rounds, best to worst</h2>
        {hasMap && <p>Hover a round to show it on the map</p>}
      </div>
      <div className="game-summary-rounds">
        {rounds.map((round) => (
          <RoundCard
            key={round.roundNumber}
            round={round}
            mapName={hasSeveralMaps ? mapNameOf(round.mapCode) : undefined}
            onHighlight={hasMap ? setHighlightedRound : undefined}
          />
        ))}
      </div>
    </main>
  )
}
