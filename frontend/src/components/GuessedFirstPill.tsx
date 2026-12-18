import PlayerAvatar from './PlayerAvatar'

interface Props {
  name: string
  color: string
  isYou: boolean
}

export default function GuessedFirstPill({ name, color, isYou }: Props) {
  return (
    <div className="guessed-first-pill" role="status" style={{ borderColor: color }}>
      <PlayerAvatar name={name} color={color} />
      <span>{isYou ? 'You' : name} guessed first</span>
    </div>
  )
}
