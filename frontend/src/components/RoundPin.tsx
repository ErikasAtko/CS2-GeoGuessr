import type { CSSProperties } from 'react'

interface Props {
  roundNumber: number
  style?: CSSProperties
}

export default function RoundPin({ roundNumber, style }: Props) {
  return (
    <span className="pin pin-guess round-pin" style={style}>
      {roundNumber}
    </span>
  )
}
