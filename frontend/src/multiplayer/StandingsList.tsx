import type { CSSProperties } from 'react'
import { formatNumber, formatOrdinal } from '../format'
import type { PlacedStanding } from './matchSummary'

const CROWDED_FROM = 6

interface Props {
  standings: PlacedStanding[]
  playerId: number | null
  colorOf: (playerId: number) => string
}

function Name({ standing, playerId, colorOf }: { standing: PlacedStanding } & Omit<Props, 'standings'>) {
  return (
    <span className="standings-name" style={{ color: colorOf(standing.playerId) }}>
      {standing.nickname}
      {standing.playerId === playerId && <span className="standings-you"> (you)</span>}
    </span>
  )
}

export default function StandingsList({ standings, playerId, colorOf }: Props) {
  const winners = standings.filter((s) => s.place === 1)
  const others = standings.filter((s) => s.place !== 1)
  const crowded = standings.length >= CROWDED_FROM

  return (
    <section className={crowded ? 'standings-list standings-list-crowded' : 'standings-list'}>
      <div className="standings-winner">
        <div className="standings-winner-names">
          <span className="standings-winner-label">Winner</span>
          {winners.map((w) => (
            <Name key={w.playerId} standing={w} playerId={playerId} colorOf={colorOf} />
          ))}
        </div>
        {winners.length > 0 && <span className="standings-winner-score">{formatNumber(winners[0].totalScore)}</span>}
      </div>
      <ol className="standings-rows">
        {others.map((s, index) => (
          <li key={s.playerId} className="standings-row" style={{ '--reveal-order': index } as CSSProperties}>
            <span className="standings-place">{formatOrdinal(s.place)}</span>
            <Name standing={s} playerId={playerId} colorOf={colorOf} />
            <span className="standings-score">{formatNumber(s.totalScore)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
