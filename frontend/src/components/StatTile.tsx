import type { ReactNode } from 'react'

interface Props {
  label: string
  value: ReactNode
}

export default function StatTile({ label, value }: Props) {
  return (
    <div className="stat-tile">
      <span className="stat-tile-label">{label}</span>
      <span className="stat-tile-value">{value}</span>
    </div>
  )
}
