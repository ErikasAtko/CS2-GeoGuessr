import type { ReactNode } from 'react'

interface Props {
  label: string
  value: ReactNode
  accent?: boolean
}

export default function StatTile({ label, value, accent = false }: Props) {
  return (
    <div className={accent ? 'stat-tile stat-tile-accent' : 'stat-tile'}>
      <span className="stat-tile-label">{label}</span>
      <span className={accent ? 'stat-tile-value stat-tile-value-accent' : 'stat-tile-value'}>{value}</span>
    </div>
  )
}
