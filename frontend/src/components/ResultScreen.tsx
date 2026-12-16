import { assetUrl } from '../api'
import { formatNumber } from '../format'
import { tierVariant } from '../tier'
import type { GuessPoint, GuessResultDto, RoundDto } from '../types'
import Button from './Button'
import MinimapGuesser from './MinimapGuesser'
import Panel from './Panel'
import RoundDots from './RoundDots'
import StatTile from './StatTile'
import Tag from './Tag'

interface Props {
  round: RoundDto
  guess: GuessPoint | null
  result: GuessResultDto
  roundNumber: number
  totalRounds: number
  totalScore: number
  nextLabel: string
  onNext: () => void
  onQuit: () => void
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
          guess={guess ?? undefined}
          actual={{ x: result.actualX, y: result.actualY }}
        />
        <div className="radar-legend">
          <span className="radar-legend-chip radar-legend-actual">Real spot</span>
          {guess && <span className="radar-legend-chip radar-legend-guess">Your guess</span>}
        </div>
      </Panel>

      <div className="round-result-details">
        <Tag variant={tierVariant(result.tier)}>{result.tier}</Tag>
        <h1 className="round-result-score">{formatNumber(result.score)}</h1>
        <p className="round-result-distance">
          {result.distanceUnits === null
            ? 'Time ran out, no guess'
            : `${formatNumber(result.distanceUnits)} units away`}
        </p>
        <div className="score-bar">
          <div className="score-bar-fill" style={{ width: `${(result.score / result.maxScore) * 100}%` }} />
        </div>

        <div className="round-result-stats">
          <Panel>
            <StatTile
              label="Total score"
              value={
                <>
                  {formatNumber(totalScore)}{' '}
                  <span className="round-result-max">/ {formatNumber(totalRounds * result.maxScore)}</span>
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
