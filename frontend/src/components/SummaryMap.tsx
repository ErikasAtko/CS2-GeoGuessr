import { assetUrl } from '../api'
import type { RoundSummaryDto } from '../types'
import Panel from './Panel'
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
  const focusedRound = rounds.find((round) => round.roundNumber === highlightedRound) ?? rounds[0]
  const mapName = mapNameOf(focusedRound.mapCode)
  const radars = [...new Map(rounds.map((round) => [round.mapCode, round.minimapUrl])).entries()]
  const shownRounds = rounds
    .filter((round) => round.mapCode === focusedRound.mapCode)
    .sort((a, b) => a.roundNumber - b.roundNumber)

  return (
    <div className="summary-map">
      <div className="summary-map-heading">
        <div>
          <p className="summary-map-label">Map</p>
          <h2>{mapName}</h2>
        </div>
        <p className="summary-map-rounds">{roundsLabel(shownRounds, rounds.length, highlightedRound)}</p>
      </div>
      <Panel className="radar-panel">
        <div className="minimap">
          {radars.map(([mapCode, minimapUrl]) => {
            const shown = mapCode === focusedRound.mapCode
            return (
              <img
                key={mapCode}
                className={shown ? 'summary-map-radar summary-map-radar-shown' : 'summary-map-radar'}
                src={assetUrl(minimapUrl)}
                alt={shown ? `${mapName} radar` : ''}
              />
            )
          })}
          {shownRounds.map(({ roundNumber, guessX, guessY, actualX, actualY }) => {
            const hasGuess = guessX !== null && guessY !== null
            return (
              <div key={roundNumber} className={pairClass(roundNumber, highlightedRound)}>
                {hasGuess && (
                  <svg className="guess-line" viewBox="0 0 100 100" aria-hidden="true">
                    <line x1={guessX * 100} y1={guessY * 100} x2={actualX * 100} y2={actualY * 100} />
                  </svg>
                )}
                <span className="pin pin-actual" style={positionOf(actualX, actualY)} />
                {hasGuess && <RoundPin roundNumber={roundNumber} style={positionOf(guessX, guessY)} />}
              </div>
            )
          })}
        </div>
      </Panel>
      <div className="summary-map-footer">
        <span className="summary-legend summary-legend-guess">Your guess</span>
        <span className="summary-legend summary-legend-actual">Real spot</span>
      </div>
    </div>
  )
}
