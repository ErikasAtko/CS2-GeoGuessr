import homeBackground from './assets/design/backgrounds/home.jpg'
import dust2Background from './assets/design/backgrounds/dust2.jpg'
import mirageBackground from './assets/design/backgrounds/mirage.jpg'
import ancientEmblem from './assets/design/maps/icons/de_ancient.png'
import anubisEmblem from './assets/design/maps/icons/de_anubis.png'
import cacheEmblem from './assets/design/maps/icons/de_cache.png'
import dust2Emblem from './assets/design/maps/icons/de_dust2.png'
import infernoEmblem from './assets/design/maps/icons/de_inferno.png'
import mirageEmblem from './assets/design/maps/icons/de_mirage.png'
import nukeEmblem from './assets/design/maps/icons/de_nuke.png'
import overpassEmblem from './assets/design/maps/icons/de_overpass.png'
import trainEmblem from './assets/design/maps/icons/de_train.png'
import vertigoEmblem from './assets/design/maps/icons/de_vertigo.png'
import ancientArt from './assets/design/maps/keyart/de_ancient.jpg'
import anubisArt from './assets/design/maps/keyart/de_anubis.jpg'
import cacheArt from './assets/design/maps/keyart/de_cache.jpg'
import dust2Art from './assets/design/maps/keyart/de_dust2.jpg'
import infernoArt from './assets/design/maps/keyart/de_inferno.jpg'
import mirageArt from './assets/design/maps/keyart/de_mirage.jpg'
import nukeArt from './assets/design/maps/keyart/de_nuke.jpg'
import overpassArt from './assets/design/maps/keyart/de_overpass.jpg'
import trainArt from './assets/design/maps/keyart/de_train.jpg'
import vertigoArt from './assets/design/maps/keyart/de_vertigo.jpg'
import { assetUrl } from './api'
import type { MapDto } from './types'

export interface MapFloor {
  name: string
  minimapUrl: string
}

export interface CatalogMap {
  code: string
  displayName: string
  keyArt: string
  emblem: string
  floors: MapFloor[]
  background?: string
}

function oneFloor(code: string): MapFloor[] {
  return [{ name: 'Upper', minimapUrl: `/images/maps/${code}.png` }]
}

function twoFloors(code: string): MapFloor[] {
  return [
    { name: 'Upper', minimapUrl: `/images/maps/${code}.png` },
    { name: 'Lower', minimapUrl: `/images/maps/${code}_lower.png` },
  ]
}

export const MAP_CATALOG: readonly CatalogMap[] = [
  {
    code: 'de_dust2',
    displayName: 'Dust II',
    keyArt: dust2Art,
    emblem: dust2Emblem,
    floors: oneFloor('de_dust2'),
    background: dust2Background,
  },
  {
    code: 'de_mirage',
    displayName: 'Mirage',
    keyArt: mirageArt,
    emblem: mirageEmblem,
    floors: oneFloor('de_mirage'),
    background: mirageBackground,
  },
  {
    code: 'de_inferno',
    displayName: 'Inferno',
    keyArt: infernoArt,
    emblem: infernoEmblem,
    floors: oneFloor('de_inferno'),
  },
  {
    code: 'de_ancient',
    displayName: 'Ancient',
    keyArt: ancientArt,
    emblem: ancientEmblem,
    floors: oneFloor('de_ancient'),
  },
  { code: 'de_anubis', displayName: 'Anubis', keyArt: anubisArt, emblem: anubisEmblem, floors: oneFloor('de_anubis') },
  {
    code: 'de_overpass',
    displayName: 'Overpass',
    keyArt: overpassArt,
    emblem: overpassEmblem,
    floors: oneFloor('de_overpass'),
  },
  { code: 'de_nuke', displayName: 'Nuke', keyArt: nukeArt, emblem: nukeEmblem, floors: twoFloors('de_nuke') },
  { code: 'de_train', displayName: 'Train', keyArt: trainArt, emblem: trainEmblem, floors: twoFloors('de_train') },
  {
    code: 'de_vertigo',
    displayName: 'Vertigo',
    keyArt: vertigoArt,
    emblem: vertigoEmblem,
    floors: twoFloors('de_vertigo'),
  },
  { code: 'de_cache', displayName: 'Cache', keyArt: cacheArt, emblem: cacheEmblem, floors: oneFloor('de_cache') },
]

export function catalogMapOf(code: string): CatalogMap | undefined {
  return MAP_CATALOG.find((map) => map.code === code)
}

export function catalogMapName(code: string): string {
  return catalogMapOf(code)?.displayName ?? code
}

export function backgroundOf(mapCodes: readonly string[]): string {
  const map = mapCodes.length === 1 ? catalogMapOf(mapCodes[0]) : undefined
  return map?.background ?? map?.keyArt ?? homeBackground
}

/** The radar of every floor of a round's map, ready to load from the backend. */
export function floorsOf(mapCode: string, minimapUrl: string): MapFloor[] {
  const [first, ...lower] = catalogMapOf(mapCode)?.floors ?? []
  return [{ name: first?.name ?? 'Upper', minimapUrl }, ...lower].map((floor) => ({
    ...floor,
    minimapUrl: assetUrl(floor.minimapUrl),
  }))
}

export function liveMapCodes(maps: MapDto[]): string[] {
  const live = new Set(maps.filter((map) => map.locationCount > 0).map((map) => map.code))
  return MAP_CATALOG.filter((map) => live.has(map.code)).map((map) => map.code)
}
