import type { ReactNode } from 'react'

interface Props {
  name: string
  tag?: ReactNode
  selected?: boolean
  disabled?: boolean
  onSelect?: () => void
  children: ReactNode
}

export default function MapTile({ name, tag, selected = false, disabled = false, onSelect, children }: Props) {
  return (
    <button
      type="button"
      className={selected ? 'map-tile map-tile-selected' : 'map-tile'}
      aria-pressed={disabled ? undefined : selected}
      disabled={disabled}
      onClick={onSelect}
    >
      <span className="map-tile-radar">{children}</span>
      <span className="map-tile-strip">
        <span className="map-tile-name">{name}</span>
        {tag}
      </span>
    </button>
  )
}
