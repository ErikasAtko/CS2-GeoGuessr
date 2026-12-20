import { describe, expect, it } from 'vitest'
import { assetUrl } from '../../src/api'
import { MAP_CATALOG } from '../../src/mapCatalog'
import { radarFloorsOf } from '../../src/radarFloors'

describe('radarFloorsOf', () => {
  it("loads every floor's radar from the backend", () => {
    const twoFloorMap = MAP_CATALOG.find((map) => map.floors.length > 1)!

    expect(radarFloorsOf(twoFloorMap.code, '/from-backend.png')).toEqual([
      { name: twoFloorMap.floors[0].name, minimapUrl: assetUrl('/from-backend.png') },
      { ...twoFloorMap.floors[1], minimapUrl: assetUrl(twoFloorMap.floors[1].minimapUrl) },
    ])
  })
})
