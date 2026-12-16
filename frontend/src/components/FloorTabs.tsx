import type { MapFloor } from '../mapCatalog'

interface Props {
  floors: MapFloor[]
  activeFloor: number
  pinFloor: number | null
  onSelect: (floor: number) => void
}

export default function FloorTabs({ floors, activeFloor, pinFloor, onSelect }: Props) {
  return (
    <div className="floor-tabs" role="tablist" aria-label="Floor">
      {floors.map((floor, index) => (
        <button
          key={floor.name}
          type="button"
          role="tab"
          className="floor-tab"
          aria-selected={index === activeFloor}
          onClick={() => onSelect(index)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={index === 0 ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
          </svg>
          {floor.name}
          {index === pinFloor && <span className="floor-tab-pin" role="img" aria-label="Your pin" />}
        </button>
      ))}
    </div>
  )
}
