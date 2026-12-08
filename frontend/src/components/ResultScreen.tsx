import { assetUrl } from '../api'
import type { GuessPoint, GuessResultDto, RoundDto } from '../types'
import Button from './Button'
import MinimapGuesser from './MinimapGuesser'
import Panel from './Panel'
import RoundDots from './RoundDots'
import StatTile from './StatTile'
import Tag, { type TagVariant } from './Tag'

interface Props {
  round: RoundDto
  guess: GuessPoint
  result: GuessResultDto
  roundNumber: number
  totalRounds: number
  totalScore: number
  nextLabel: string
  onNext: () => void
  onQuit: () => void
}

const MAX_ROUND_SCORE = 5000

function formatNumber(value: number) {
  return value.toLocaleString('en-US')
}

export default function ResultScreen({
  round,
  guess,
  result,
  roundNumber,
  totalRounds,
  totalScore,
  nextLabel,
  onNext,
  onQuit,
}: Props) {
  return (
    <main className="round-result">
      <img className="round-result-backdrop" src={assetUrl(round.imageUrl)} alt="" />

      <Panel className="radar-panel round-result-radar">
        <MinimapGuesser
          minimapUrl={assetUrl(round.minimapUrl)}
          guess={guess}
          actual={{ x: result.actualX, y: result.actualY }}
        />
        <div className="radar-legend">
          <span className="radar-legend-chip radar-legend-actual">Real spot</span>
          <span className="radar-legend-chip radar-legend-guess">Your guess</span>
        </div>
      </Panel>

      <div className="round-result-details">
        <Tag variant={result.tier.toLowerCase() as TagVariant}>{result.tier}</Tag>
        <h1 className="round-result-score">{formatNumber(result.score)}</h1>
        <p className="round-result-distance">{formatNumber(Math.round(result.distanceUnits))} units away</p>
        <div className="score-bar">
          <div className="score-bar-fill" style={{ width: `${(result.score / MAX_ROUND_SCORE) * 100}%` }} />
        </div>

        <div className="round-result-stats">
          <Panel>
            <StatTile
              label="Total score"
              value={
                <>
                  {formatNumber(totalScore)}{' '}
                  <span className="round-result-max">/ {formatNumber(totalRounds * MAX_ROUND_SCORE)}</span>
                </>
              }
            />
          </Panel>
          <Panel>
            <StatTile label="Round" value={`${roundNumber} / ${totalRounds}`} />
            <RoundDots current={roundNumber} total={totalRounds} />
          </Panel>
        </div>

        <div className="round-result-actions">
          <Button className="round-result-next" onClick={onNext}>
            {nextLabel}
          </Button>
          <Button className="round-result-quit" variant="secondary" onClick={onQuit}>
            Quit
          </Button>
        </div>
      </div>
    </main>
  )
}
