import { assetUrl } from '../api'
import { formatNumber } from '../format'
import type { RoundSummaryDto } from '../types'
import RoundPin from './RoundPin'
import Tag, { type TagVariant } from './Tag'

interface Props {
  round: RoundSummaryDto
  mapName?: string
  onHighlight?: (roundNumber: number | null) => void
}

export default function RoundCard({ round, mapName, onHighlight }: Props) {
  const highlight = () => onHighlight?.(round.roundNumber)
  const clear = () => onHighlight?.(null)

  return (
    <article
      className="round-card"
      tabIndex={onHighlight ? 0 : undefined}
      onMouseEnter={highlight}
      onMouseLeave={clear}
      onFocus={highlight}
      onBlur={clear}
    >
      <div className="round-card-image">
        <img src={assetUrl(round.imageUrl)} alt="" />
        <RoundPin roundNumber={round.roundNumber} />
      </div>
      <div className="round-card-body">
        {mapName !== undefined && <span className="round-card-label">{mapName}</span>}
        <div className="round-card-heading">
          <span className="round-card-label">Round {round.roundNumber}</span>
          <Tag variant={round.tier.toLowerCase() as TagVariant}>{round.tier}</Tag>
        </div>
        <span className="round-card-score">{formatNumber(round.score)}</span>
        <span className="round-card-distance">{formatNumber(round.distanceUnits)} units</span>
      </div>
    </article>
  )
}
