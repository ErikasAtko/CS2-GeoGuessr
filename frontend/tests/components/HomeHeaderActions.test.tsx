import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import HomeHeaderActions from '../../src/components/HomeHeaderActions'

describe('HomeHeaderActions', () => {
  it('only offers "Last match" once a match has been finished', () => {
    const { rerender } = render(<HomeHeaderActions hasLastMatch={false} nickname={null} onOpenLastMatch={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Last match' })).toHaveProperty('disabled', true)

    const onOpenLastMatch = vi.fn()
    rerender(<HomeHeaderActions hasLastMatch nickname={null} onOpenLastMatch={onOpenLastMatch} />)
    fireEvent.click(screen.getByRole('button', { name: 'Last match' }))

    expect(onOpenLastMatch).toHaveBeenCalledOnce()
  })

  it.each([
    ['shadow fox', 'SF'],
    ['ace', 'AC'],
  ])('shows the nickname "%s" with the initials %s', (nickname, initials) => {
    render(<HomeHeaderActions hasLastMatch={false} nickname={nickname} onOpenLastMatch={vi.fn()} />)

    expect(screen.getByText(initials)).toBeTruthy()
    expect(screen.getByText(nickname)).toBeTruthy()
  })

  it('opens "How to play" and closes it with "Got it"', () => {
    render(<HomeHeaderActions hasLastMatch={false} nickname={null} onOpenLastMatch={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    expect(screen.getByRole('dialog', { name: 'How to play' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes "How to play" when the player clicks outside it', () => {
    render(<HomeHeaderActions hasLastMatch={false} nickname={null} onOpenLastMatch={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    fireEvent.click(screen.getByRole('dialog'))

    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
