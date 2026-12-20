import { useState } from 'react'
import { radarFloorsOf } from '../radarFloors'
import type { RoundSummaryDto } from '../types'
import FloorTabs from './FloorTabs'
import Panel from './Panel'
import PinElsewhereNote from './PinElsewhereNote'
import RoundPin from './RoundPin'

interface Props {
  rounds: RoundSummaryDto[]
  mapNameOf: (mapCode: string) => string
  highlightedRound: number | null
}

function positionOf(x: number, y: number) {
  return { left: `${x * 100}%`, top: `${y * 100}%` }
}

function pairClass(roundNumber: number, highlightedRound: number | null) {
  if (highlightedRound === null) return 'summary-pair'
  return roundNumber === highlightedRound ? 'summary-pair summary-pair-active' : 'summary-pair summary-pair-dimmed'
}

function roundsLabel(shownRounds: RoundSummaryDto[], totalRounds: number, highlightedRound: number | null) {
  if (highlightedRound !== null) return `Round ${highlightedRound}`
  if (shownRounds.length === totalRounds) return 'All rounds'
  const numbers = shownRounds.map((round) => round.roundNumber).join(', ')
  return shownRounds.length === 1 ? `Round ${numbers}` : `Rounds ${numbers}`
}

export default function SummaryMap({ rounds, mapNameOf, highlightedRound }: Props) {
  // By round number, not the round object: the parent may hand over fresh copies of the same rounds on any render.
  const [chosenFloor, setChosenFloor] = useState<{ roundNumber: number; floor: number } | null>(null)
  const highlighted = rounds.find((round) => round.roundNumber === highlightedRound)
  const focusedRound = highlighted ?? rounds[0]
  const mapName = mapNameOf(focusedRound.mapCode)
  const floors = radarFloorsOf(focusedRound.mapCode, focusedRound.minimapUrl)
  const activeFloor =
    chosenFloor?.roundNumber === focusedRound.roundNumber
      ? chosenFloor.floor
      : Math.min(focusedRound.actualFloor, floors.length - 1)
  const radars = [...new Map(rounds.map((round) => [round.mapCode, round.minimapUrl])).entries()].flatMap(
    ([mapCode, minimapUrl]) => radarFloorsOf(mapCode, minimapUrl).map((floor, index) => ({ mapCode, index, ...floor })),
  )
  const shownRounds = rounds
    .filter((round) => round.mapCode === focusedRound.mapCode)
    .sort((a, b) => a.roundNumber - b.roundNumber)
  const elsewhereFloor = highlighted?.guessFloor ?? activeFloor
  const hasTabs = floors.length > 1

  return (
    <div className="summary-map">
      <div className="summary-map-heading">
        <div>
          <p className="summary-map-label">Map</p>
          <h2>{mapName}</h2>
        </div>
        <p className="summary-map-rounds">{roundsLabel(shownRounds, rounds.length, highlightedRound)}</p>
      </div>
      {hasTabs && (
        <FloorTabs
          floors={floors}
          activeFloor={activeFloor}
          pinFloor={highlighted?.guessFloor ?? null}
          onSelect={(floor) => setChosenFloor({ roundNumber: focusedRound.roundNumber, floor })}
        />
      )}
      <Panel className={hasTabs ? 'radar-panel radar-panel-tabbed' : 'radar-panel'}>
        <div className="minimap">
          {radars.map(({ mapCode, index, minimapUrl }) => {
            const shown = mapCode === focusedRound.mapCode && index === activeFloor
            return (
              <img
                key={`${mapCode}-${index}`}
                className={shown ? 'summary-map-radar summary-map-radar-shown' : 'summary-map-radar'}
                src={minimapUrl}
                alt={shown ? `${mapName} radar` : ''}
              />
            )
          })}
          {shownRounds.map(({ roundNumber, guessX, guessY, guessFloor, actualX, actualY, actualFloor }) => {
            const hasGuess = guessX !== null && guessY !== null && guessFloor === activeFloor
            const actualShown = actualFloor === activeFloor
            return (
              <div key={roundNumber} className={pairClass(roundNumber, highlightedRound)}>
                {hasGuess && actualShown && (
                  <svg className="guess-line" viewBox="0 0 100 100" aria-hidden="true">
                    <line x1={guessX * 100} y1={guessY * 100} x2={actualX * 100} y2={actualY * 100} />
                  </svg>
                )}
                {actualShown && <span className="pin pin-actual" style={positionOf(actualX, actualY)} />}
                {hasGuess && <RoundPin roundNumber={roundNumber} style={positionOf(guessX, guessY)} />}
              </div>
            )
          })}
        </div>
        {elsewhereFloor !== activeFloor && floors[elsewhereFloor] && (
          <PinElsewhereNote floorName={floors[elsewhereFloor].name} />
        )}
      </Panel>
      <div className="summary-map-footer">
        <span className="summary-legend summary-legend-guess">Your guess</span>
        <span className="summary-legend summary-legend-actual">Real spot</span>
      </div>
    </div>
  )
}
