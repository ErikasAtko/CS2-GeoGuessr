interface Props {
  floorName: string
}

export default function PinElsewhereNote({ floorName }: Props) {
  return (
    <p className="pin-elsewhere-note" role="status">
      <span className="pin-elsewhere-ring" aria-hidden="true" />
      {`Your pin is on the ${floorName} floor`}
    </p>
  )
}
