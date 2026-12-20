import { assetUrl } from './api'
import { floorsOf, type MapFloor } from './mapCatalog'

/** The radar of every floor of a round's map, ready to load from the backend. */
export function radarFloorsOf(mapCode: string, minimapUrl: string): MapFloor[] {
  return floorsOf(mapCode, minimapUrl).map((floor) => ({ ...floor, minimapUrl: assetUrl(floor.minimapUrl) }))
}
