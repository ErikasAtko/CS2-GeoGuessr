import { afterEach, describe, expect, it } from 'vitest'
import { cssTimeMs } from '../../src/motion'

describe('cssTimeMs', () => {
  afterEach(() => document.documentElement.removeAttribute('style'))

  it.each([
    ['500ms', 500],
    ['0.5s', 500],
  ])('reads %s as %i milliseconds', (time, ms) => {
    document.documentElement.style.setProperty('--delay', time)

    expect(cssTimeMs('--delay')).toBe(ms)
  })

  it.each([
    ['missing', null],
    ['not a time', 'soon'],
  ])('falls back to no delay when the variable is %s', (_, value) => {
    if (value) document.documentElement.style.setProperty('--delay', value)

    expect(cssTimeMs('--delay')).toBe(0)
  })
})
