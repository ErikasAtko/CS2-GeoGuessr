import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import RoundTimer from '../../src/components/RoundTimer'

describe('RoundTimer', () => {
  it('turns red once the time left reaches warnAt', () => {
    const { rerender } = render(<RoundTimer secondsLeft={11} totalSeconds={60} warnAt={10} />)
    const timer = screen.getByRole('timer', { name: 'Time left' })

    expect(timer.textContent).toBe('0:11')
    expect(timer.className).not.toContain('round-timer-warning')

    rerender(<RoundTimer secondsLeft={10} totalSeconds={60} warnAt={10} />)

    expect(timer.textContent).toBe('0:10')
    expect(timer.className).toContain('round-timer-warning')
  })
})
