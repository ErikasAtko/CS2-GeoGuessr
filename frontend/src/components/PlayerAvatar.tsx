interface Props {
  name: string
  color: string
}

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/)
  const initials = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  return initials.toUpperCase()
}

export default function PlayerAvatar({ name, color }: Props) {
  return (
    <span className="player-avatar" style={{ background: color }} aria-hidden="true">
      {initialsOf(name)}
    </span>
  )
}
