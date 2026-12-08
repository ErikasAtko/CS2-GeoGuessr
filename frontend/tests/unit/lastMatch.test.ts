import { describe, expect, it } from 'vitest'
import { loadLastMatch, saveLastMatch } from '../../src/lastMatch'
import { summaryOf, summaryRound } from '../helpers'

describe('last match storage', () => {
  const summary = summaryOf([summaryRound(1), summaryRound(2)])

  it('loads back exactly the match that was saved', () => {
    saveLastMatch({ summary, mapChoice: { kind: 'map', code: 'de_mirage' } })

    expect(loadLastMatch()).toEqual({ summary, mapChoice: { kind: 'map', code: 'de_mirage' } })
  })

  it('is empty before any match was finished', () => {
    expect(loadLastMatch()).toBeNull()
  })

  it('ignores a corrupted entry instead of crashing the home screen', () => {
    localStorage.setItem('cs2geo.lastMatch', '{not json')

    expect(loadLastMatch()).toBeNull()
  })

  it('reads an entry without a map choice as "unknown"', () => {
    localStorage.setItem('cs2geo.lastMatch', JSON.stringify({ summary }))

    expect(loadLastMatch()?.mapChoice).toEqual({ kind: 'unknown' })
  })
})
