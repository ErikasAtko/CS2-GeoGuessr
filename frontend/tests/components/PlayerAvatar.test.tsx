import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PlayerAvatar from '../../src/components/PlayerAvatar'

describe('PlayerAvatar', () => {
  it('shows the first two letters of a one-word name and the first letter of each word otherwise', () => {
    const { container, rerender } = render(<PlayerAvatar name="Lukas" color="var(--player-1)" />)
    expect(container.textContent).toBe('LU')

    rerender(<PlayerAvatar name="Player 5" color="var(--player-5)" />)
    expect(container.textContent).toBe('P5')
  })
})
