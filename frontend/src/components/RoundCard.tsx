import { assetUrl } from '../api'
import { formatNumber } from '../format'
import { tierVariant } from '../tier'
import type { RoundSummaryDto } from '../types'
import RoundPin from './RoundPin'
import Tag from './Tag'

interface Props {
  round: RoundSummaryDto
  mapName?: string
  onHighlight?: (roundNumber: number | null) => void
}

export default function RoundCard({ round, mapName, onHighlight }: Props) {
  const highlight = () => onHighlight?.(round.roundNumber)
  const clear = () => onHighlight?.(null)

  return (
    <button
      type="button"
      className="round-card"
      disabled={!onHighlight}
      onClick={highlight}
      onMouseEnter={highlight}
      onMouseLeave={clear}
      onFocus={highlight}
      onBlur={clear}
    >
      <span className="round-card-image">
        <img src={assetUrl(round.imageUrl)} alt="" />
        <RoundPin roundNumber={round.roundNumber} />
      </span>
      <span className="round-card-body">
        {mapName !== undefined && <span className="round-card-label">{mapName}</span>}
        <span className="round-card-heading">
          <span className="round-card-label">Round {round.roundNumber}</span>
          <Tag variant={tierVariant(round.tier)}>{round.tier}</Tag>
        </span>
        <span className="round-card-score">{formatNumber(round.score)}</span>
        <span className="round-card-distance">
          {round.distanceUnits === null ? 'No guess' : `${formatNumber(round.distanceUnits)} units`}
        </span>
      </span>
    </button>
  )
}
