import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useCountUp } from '../../src/hooks/useCountUp'

describe('useCountUp', () => {
  it('holds zero through the delay, then passes through values on the way and stops at the target', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useCountUp(4000, 400, 500))
    expect(result.current).toBe(0)

    act(() => vi.advanceTimersByTime(450))
    expect(result.current).toBe(0)

    act(() => vi.advanceTimersByTime(250))
    expect(result.current).toBeGreaterThan(0)
    expect(result.current).toBeLessThan(4000)

    act(() => vi.advanceTimersByTime(400))
    expect(result.current).toBe(4000)
  })

  it('shows the target at once when the player asked for reduced motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }))
    const { result } = renderHook(() => useCountUp(4000, 400, 500))

    expect(result.current).toBe(4000)
  })
})
