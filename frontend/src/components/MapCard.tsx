import type { CatalogMap } from '../mapCatalog'
import Checkbox from './Checkbox'
import Tag from './Tag'

interface Props {
  map: CatalogMap
  live: boolean
  selected: boolean
  onToggle: () => void
}

export default function MapCard({ map, live, selected, onToggle }: Props) {
  const classes = ['map-card', live && selected && 'map-card-selected', !live && 'map-card-soon']
    .filter(Boolean)
    .join(' ')

  return (
    <button
      type="button"
      className={classes}
      aria-pressed={live ? selected : undefined}
      disabled={!live}
      onClick={onToggle}
    >
      <img className="map-card-art" src={map.keyArt} alt="" draggable={false} />
      <img className="map-card-emblem" src={map.emblem} alt="" draggable={false} />
      <span className="map-card-name">{map.displayName}</span>
      {live ? <Checkbox state={selected ? 'checked' : 'empty'} /> : <Tag variant="soon">Soon</Tag>}
    </button>
  )
}
