import { initialsOf } from '../format'

interface Props {
  name: string
  color: string
}

export default function PlayerAvatar({ name, color }: Props) {
  return (
    <span className="player-avatar" style={{ background: color }} aria-hidden="true">
      {initialsOf(name)}
    </span>
  )
}
