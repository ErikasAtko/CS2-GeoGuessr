import { formatNumber } from '../format'
import StatTile from './StatTile'

interface Props {
  mapName: string
  roundNumber: number
  totalRounds: number
  score: number
}

export default function RoundStats({ mapName, roundNumber, totalRounds, score }: Props) {
  return (
    <div className="round-stats">
      <StatTile label="Map" value={mapName} />
      <StatTile label="Round" value={`${roundNumber} / ${totalRounds}`} />
      <StatTile label="Score" value={formatNumber(score)} accent />
    </div>
  )
}
