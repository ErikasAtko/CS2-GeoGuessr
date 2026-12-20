import { describe, expect, it } from 'vitest'
import { loadLastMatch, saveLastMatch } from '../../src/lastMatch'
import { summaryOf, summaryRound } from '../helpers'

describe('last match storage', () => {
  const summary = summaryOf([summaryRound(1), summaryRound(2)])

  it('loads back exactly the match that was saved', () => {
    saveLastMatch({ summary, mapCodes: ['de_dust2', 'de_mirage'] })

    expect(loadLastMatch()).toEqual({ summary, mapCodes: ['de_dust2', 'de_mirage'] })
  })

  it('is empty before any match was finished', () => {
    expect(loadLastMatch()).toBeNull()
  })

  it('ignores a corrupted entry instead of crashing the home screen', () => {
    localStorage.setItem('cs2geo.lastMatch', '{not json')

    expect(loadLastMatch()).toBeNull()
  })

  it.each([
    ['a summary saved without its maps', { summary }],
    ['a summary saved with an empty map list', { summary, mapCodes: [] }],
    ['a match from before several maps could be picked', { summary, mapChoice: { kind: 'map', code: 'de_mirage' } }],
    ['a bare summary, without the match around it', summary],
    [
      'a summary from before rounds had a map',
      { summary: summaryOf([summaryRound(1, { mapCode: '' })]), mapCodes: ['de_dust2'] },
    ],
    ['a summary with no rounds', { summary: summaryOf([]), mapCodes: ['de_dust2'] }],
    ['null', null],
  ])('treats %s as no last match', (_, saved) => {
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify(saved))

    expect(loadLastMatch()).toBeNull()
  })

  // Every map had one floor before floors were stored, so a match saved then is still worth showing.
  it('keeps a match saved before rounds had a floor, with its rounds on the upper floor', () => {
    const before = summaryOf([
      summaryRound(1, { actualFloor: undefined, guessFloor: undefined }),
      summaryRound(2, { actualFloor: undefined, guessFloor: undefined, guessX: null, guessY: null }),
    ])
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify({ summary: before, mapCodes: ['de_dust2'] }))

    const rounds = loadLastMatch()!.summary.rounds
    expect(rounds.map((r) => [r.actualFloor, r.guessFloor])).toEqual([
      [0, 0],
      [0, null],
    ])
  })
})
