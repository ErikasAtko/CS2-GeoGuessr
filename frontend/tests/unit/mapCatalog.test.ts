import { describe, expect, it } from 'vitest'
import { floorsOf, MAP_CATALOG } from '../../src/mapCatalog'

describe('floorsOf', () => {
  it("uses the round's radar for the first floor and the catalog's radar for the lower one", () => {
    const twoFloorMap = MAP_CATALOG.find((map) => map.floors.length > 1)!

    expect(floorsOf(twoFloorMap.code, '/from-backend.png')).toEqual([
      { name: twoFloorMap.floors[0].name, minimapUrl: '/from-backend.png' },
      twoFloorMap.floors[1],
    ])
  })

  it('gives a map the catalog does not know one floor', () => {
    expect(floorsOf('de_unknown', '/from-backend.png')).toEqual([{ name: 'Upper', minimapUrl: '/from-backend.png' }])
  })
})
