import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useCountdown } from '../../src/hooks/useCountdown'

describe('useCountdown', () => {
  it('counts down to zero and calls onExpire once', () => {
    vi.useFakeTimers()
    const onExpire = vi.fn()
    const deadline = new Date(Date.now() + 3000)
    const { result } = renderHook(() => useCountdown(deadline, onExpire))

    expect(result.current).toBe(3)

    act(() => vi.advanceTimersByTime(1000))
    expect(result.current).toBe(2)
    expect(onExpire).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(2000))
    expect(result.current).toBe(0)

    act(() => vi.advanceTimersByTime(5000))
    expect(onExpire).toHaveBeenCalledOnce()
  })
})
