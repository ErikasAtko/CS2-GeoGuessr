import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import HomeHeaderActions from '../../src/components/HomeHeaderActions'

const guest = { loggedIn: false, onLogIn: vi.fn(), onCreateAccount: vi.fn(), onLogOut: vi.fn() }

describe('HomeHeaderActions', () => {
  it('only offers "Last match" once a match has been finished', () => {
    const { rerender } = render(
      <HomeHeaderActions {...guest} hasLastMatch={false} player={null} onOpenLastMatch={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: 'Last match' })).toHaveProperty('disabled', true)

    const onOpenLastMatch = vi.fn()
    rerender(<HomeHeaderActions {...guest} hasLastMatch player={null} onOpenLastMatch={onOpenLastMatch} />)
    fireEvent.click(screen.getByRole('button', { name: 'Last match' }))

    expect(onOpenLastMatch).toHaveBeenCalledOnce()
  })

  it.each([
    ['shadow fox', 'SF'],
    ['ace', 'AC'],
  ])('shows the nickname "%s" with the initials %s', (nickname, initials) => {
    render(
      <HomeHeaderActions
        {...guest}
        hasLastMatch={false}
        player={{ nickname, token: 'guest-token' }}
        onOpenLastMatch={vi.fn()}
      />,
    )

    expect(screen.getByText(initials)).toBeTruthy()
    expect(screen.getByText(nickname)).toBeTruthy()
  })

  it('offers to log in, or to log out once logged in', () => {
    const onLogIn = vi.fn()
    const onLogOut = vi.fn()
    const actions = { hasLastMatch: false, onOpenLastMatch: vi.fn(), onLogIn, onCreateAccount: vi.fn(), onLogOut }
    const { rerender } = render(<HomeHeaderActions {...actions} player={null} loggedIn={false} />)

    expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(onLogIn).toHaveBeenCalledOnce()

    rerender(<HomeHeaderActions {...actions} player={{ nickname: 'ace', token: 'account-token' }} loggedIn />)
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(onLogOut).toHaveBeenCalledOnce()
  })

  it('opens "How to play" and closes it with "Got it"', () => {
    render(<HomeHeaderActions {...guest} hasLastMatch={false} player={null} onOpenLastMatch={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    expect(screen.getByRole('dialog', { name: 'How to play' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes "How to play" when the player presses outside it', () => {
    render(<HomeHeaderActions {...guest} hasLastMatch={false} player={null} onOpenLastMatch={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
    fireEvent.mouseDown(screen.getByRole('dialog'))

    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
