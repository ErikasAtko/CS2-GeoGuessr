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
    [
      'a summary from before rounds had a floor',
      { summary: summaryOf([summaryRound(1, { actualFloor: undefined })]), mapCodes: ['de_dust2'] },
    ],
    ['null', null],
  ])('treats %s as no last match', (_, saved) => {
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify(saved))

    expect(loadLastMatch()).toBeNull()
  })
})
