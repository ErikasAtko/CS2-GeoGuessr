interface Props {
  current: number
  total: number
}

function dotClass(roundNumber: number, current: number) {
  if (roundNumber === current) return 'round-dot round-dot-current'
  return roundNumber < current ? 'round-dot round-dot-done' : 'round-dot'
}

export default function RoundDots({ current, total }: Props) {
  return (
    <div className="round-dots" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={dotClass(index + 1, current)} />
      ))}
    </div>
  )
}
