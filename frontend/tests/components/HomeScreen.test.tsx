import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import HomeScreen from '../../src/components/HomeScreen'

function renderHome() {
  const props = { onPlaySingle: vi.fn(), onCreateLobby: vi.fn(), onJoinLobby: vi.fn() }
  render(<HomeScreen {...props} />)
  return props
}

describe('HomeScreen', () => {
  it('opens singleplayer from its card', () => {
    const props = renderHome()

    fireEvent.click(screen.getByRole('button', { name: 'Play' }))

    expect(props.onPlaySingle).toHaveBeenCalledOnce()
  })

  it('opens multiplayer from its card', () => {
    const props = renderHome()

    fireEvent.click(screen.getByRole('button', { name: 'Create a lobby' }))

    expect(props.onCreateLobby).toHaveBeenCalledOnce()
  })

  it('does not let the player start a mode that is not ready yet', () => {
    renderHome()

    expect(screen.getByRole('button', { name: 'Coming soon' })).toHaveProperty('disabled', true)
  })

  it('joins a lobby with the code cleaned up, however the player typed it', () => {
    const props = renderHome()

    fireEvent.change(screen.getByLabelText('Got a lobby code?'), { target: { value: ' k7q-2xm ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))

    expect(props.onJoinLobby).toHaveBeenCalledWith('K7Q2XM')
  })

  it('does not try to join with an empty code', () => {
    const props = renderHome()

    fireEvent.change(screen.getByLabelText('Got a lobby code?'), { target: { value: ' - ' } })

    expect(screen.getByRole('button', { name: 'Join' })).toHaveProperty('disabled', true)
    fireEvent.submit(screen.getByLabelText('Got a lobby code?').closest('form')!)
    expect(props.onJoinLobby).not.toHaveBeenCalled()
  })

  it('moves the carousel with its arrows, wrapping around at the ends', () => {
    renderHome()
    const centreTitle = () => document.querySelector('.mode-card-centre h2')?.textContent

    expect(centreTitle()).toBe('Multiplayer')
    fireEvent.click(screen.getByRole('button', { name: 'Next mode' }))
    expect(centreTitle()).toBe('Daily')
    fireEvent.click(screen.getByRole('button', { name: 'Next mode' }))
    expect(centreTitle()).toBe('Singleplayer')
    fireEvent.click(screen.getByRole('button', { name: 'Previous mode' }))
    expect(centreTitle()).toBe('Daily')
  })

  it('brings a side card to the centre when it is clicked', () => {
    renderHome()

    fireEvent.click(screen.getByRole('heading', { name: 'Singleplayer' }))

    expect(document.querySelector('.mode-card-centre h2')?.textContent).toBe('Singleplayer')
  })
})
