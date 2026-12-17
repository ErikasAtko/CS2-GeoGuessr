import type { CSSProperties, ReactNode } from 'react'
import { assetUrl } from '../api'
import { formatNumber } from '../format'
import { tierVariant } from '../tier'
import type { GuessPoint, GuessResultDto, RoundDto } from '../types'
import Button from './Button'
import MinimapGuesser, { type ExtraGuess } from './MinimapGuesser'
import Panel from './Panel'
import RoundDots from './RoundDots'
import StatTile from './StatTile'
import Tag from './Tag'

interface Props {
  round: Pick<RoundDto, 'imageUrl' | 'minimapUrl'>
  guess: GuessPoint | null
  /** Your guess's pin, line and legend colour; the accent when left out. */
  guessColor?: string
  otherGuesses?: ExtraGuess[]
  result: GuessResultDto
  roundNumber: number
  totalRounds: number
  totalScore: number
  nextLabel: string
  nextDisabled?: boolean
  leaderboard?: ReactNode
  onNext: () => void
  onQuit: () => void
}

export default function ResultScreen({
  round,
  guess,
  guessColor,
  otherGuesses,
  result,
  roundNumber,
  totalRounds,
  totalScore,
  nextLabel,
  nextDisabled = false,
  leaderboard,
  onNext,
  onQuit,
}: Props) {
  const style = guessColor ? ({ '--guess-color': guessColor } as CSSProperties) : undefined

  return (
    <main className="round-result" style={style}>
      <img className="round-result-backdrop" src={assetUrl(round.imageUrl)} alt="" />

      <Panel className="radar-panel round-result-radar">
        <MinimapGuesser
          minimapUrl={assetUrl(round.minimapUrl)}
          guess={guess ?? undefined}
          extraGuesses={otherGuesses}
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

        {leaderboard}

        <div className="round-result-actions">
          <Button className="round-result-next" onClick={onNext} disabled={nextDisabled}>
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
