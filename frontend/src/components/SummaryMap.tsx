import { assetUrl } from '../api'
import type { FinishedRound } from '../hooks/useGame'
import type { GuessPoint } from '../types'
import Panel from './Panel'
import RoundPin from './RoundPin'

interface Props {
  rounds: FinishedRound[]
  bestRound: number
  highlightedRound: number | null
}

function positionOf(point: GuessPoint) {
  return { left: `${point.x * 100}%`, top: `${point.y * 100}%` }
}

function pairClass(roundNumber: number, highlightedRound: number | null) {
  if (highlightedRound === null) return 'summary-pair'
  return roundNumber === highlightedRound ? 'summary-pair summary-pair-active' : 'summary-pair summary-pair-dimmed'
}

function roundsLabel(shownRounds: FinishedRound[], totalRounds: number, highlightedRound: number | null) {
  if (highlightedRound !== null) return `Round ${highlightedRound}`
  if (shownRounds.length === totalRounds) return 'All rounds'
  const numbers = shownRounds.map((round) => round.roundNumber).join(', ')
  return shownRounds.length === 1 ? `Round ${numbers}` : `Rounds ${numbers}`
}

export default function SummaryMap({ rounds, bestRound, highlightedRound }: Props) {
  const focusedRound = highlightedRound ?? bestRound
  const shownMap = rounds.find((round) => round.roundNumber === focusedRound) ?? rounds[0]
  const shownRounds = rounds.filter((round) => round.mapCode === shownMap.mapCode)

  return (
    <div className="summary-map">
      <div className="summary-map-heading">
        <div>
          <p className="summary-map-label">Map</p>
          <h2>{shownMap.mapName}</h2>
        </div>
        <p className="summary-map-rounds">{roundsLabel(shownRounds, rounds.length, highlightedRound)}</p>
      </div>
      <Panel className="radar-panel">
        <div className="minimap">
          <img src={assetUrl(shownMap.minimapUrl)} alt={`${shownMap.mapName} radar`} />
          {shownRounds.map(({ roundNumber, guess, actual }) => (
            <div key={roundNumber} className={pairClass(roundNumber, highlightedRound)}>
              <svg className="guess-line" viewBox="0 0 100 100" aria-hidden="true">
                <line x1={guess.x * 100} y1={guess.y * 100} x2={actual.x * 100} y2={actual.y * 100} />
              </svg>
              <span className="pin pin-actual" style={positionOf(actual)} />
              <RoundPin roundNumber={roundNumber} style={positionOf(guess)} />
            </div>
          ))}
        </div>
      </Panel>
      <div className="summary-map-footer">
        <span className="summary-legend summary-legend-guess">Your guess</span>
        <span className="summary-legend summary-legend-actual">Real spot</span>
      </div>
    </div>
  )
}
