import { describe, expect, it } from 'vitest'
import { assetUrl } from '../../src/api'
import { catalogMapName, floorsOf, MAP_CATALOG } from '../../src/mapCatalog'

describe('catalogMapName', () => {
  it('names a known map and falls back to the code of an unknown one', () => {
    expect(catalogMapName(MAP_CATALOG[0].code)).toBe(MAP_CATALOG[0].displayName)
    expect(catalogMapName('de_unknown')).toBe('de_unknown')
  })
})

describe('floorsOf', () => {
  it("uses the round's radar for the first floor and the catalog's radar for the lower one", () => {
    const twoFloorMap = MAP_CATALOG.find((map) => map.floors.length > 1)!

    expect(floorsOf(twoFloorMap.code, '/from-backend.png')).toEqual([
      { name: twoFloorMap.floors[0].name, minimapUrl: assetUrl('/from-backend.png') },
      { ...twoFloorMap.floors[1], minimapUrl: assetUrl(twoFloorMap.floors[1].minimapUrl) },
    ])
  })

  it('gives a map the catalog does not know one floor', () => {
    expect(floorsOf('de_unknown', '/from-backend.png')).toEqual([
      { name: 'Upper', minimapUrl: assetUrl('/from-backend.png') },
    ])
  })
})
