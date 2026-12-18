import type { CSSProperties, ReactNode } from 'react'
import { formatNumber } from '../format'
import { sharedRanks } from '../ranks'

const CROWDED_FROM = 5

export interface ScoreboardRow {
  playerId: number
  name: string
  color: string
  score: number
  /** Rows this line moved up (positive) or down (negative) since the last standings; it slides in from there. */
  rowsMoved?: number
}

export interface ScoreboardColumn {
  header: ReactNode
  className?: string
  cell: (row: ScoreboardRow) => ReactNode
}

interface Props {
  rows: ScoreboardRow[]
  playerId: number | null
  columns?: ScoreboardColumn[]
  afterName?: (row: ScoreboardRow) => ReactNode
}

export default function ScoreboardTable({ rows, playerId, columns = [], afterName }: Props) {
  const crowded = rows.length >= CROWDED_FROM
  const ranks = sharedRanks(rows.map((row) => row.score))

  return (
    <div className={crowded ? 'scoreboard scoreboard-crowded' : 'scoreboard'}>
      <table>
        <thead>
          <tr>
            <th className="scoreboard-rank">#</th>
            <th className="scoreboard-player">Player</th>
            {columns.map((column, i) => (
              <th key={i} className={column.className}>
                {column.header}
              </th>
            ))}
            <th className="scoreboard-score">Score</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const isYou = row.playerId === playerId
            const moving = !!row.rowsMoved
            const className = [isYou && 'player-row-you', moving && 'scoreboard-row-moving'].filter(Boolean).join(' ')
            return (
              <tr
                key={row.playerId}
                className={className || undefined}
                style={{ '--player-color': row.color, '--rows-moved': row.rowsMoved } as CSSProperties}
              >
                <td className="scoreboard-rank">{ranks[index]}</td>
                <td className="scoreboard-player">
                  <span className="scoreboard-name">{row.name}</span>
                  {isYou && <span className="scoreboard-you"> (you)</span>}
                  {afterName?.(row)}
                </td>
                {columns.map((column, i) => (
                  <td key={i} className={column.className}>
                    {column.cell(row)}
                  </td>
                ))}
                <td className="scoreboard-score">{formatNumber(row.score)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
