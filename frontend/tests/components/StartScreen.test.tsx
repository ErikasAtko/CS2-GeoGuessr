import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import StartScreen from '../../src/components/StartScreen'
import { dust2, mirage } from '../helpers'

describe('StartScreen', () => {
  it('starts on the first live map when the player picks nothing', () => {
    const onStart = vi.fn()
    render(<StartScreen maps={[dust2, mirage]} onStart={onStart} />)

    expect(screen.getByText('Dust II · 5 rounds')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))

    expect(onStart).toHaveBeenCalledWith('de_dust2')
  })

  it('starts on the map the player picked', () => {
    const onStart = vi.fn()
    render(<StartScreen maps={[dust2, mirage]} onStart={onStart} />)

    fireEvent.click(screen.getByRole('button', { name: /Mirage/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))

    expect(screen.getByRole('button', { name: /Mirage/ }).getAttribute('aria-pressed')).toBe('true')
    expect(onStart).toHaveBeenCalledWith('de_mirage')
  })

  it('starts without a map for "Any map", so the backend mixes them', () => {
    const onStart = vi.fn()
    render(<StartScreen maps={[dust2, mirage]} onStart={onStart} />)

    fireEvent.click(screen.getByRole('button', { name: /Any map/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))

    expect(onStart).toHaveBeenCalledWith(undefined)
  })

  it('shows upcoming maps as "Soon" and does not let the player pick them', () => {
    render(<StartScreen maps={[dust2, mirage]} onStart={vi.fn()} />)

    const inferno = screen.getByRole('button', { name: /Inferno/ })
    expect(inferno).toHaveProperty('disabled', true)
    expect(inferno.textContent).toContain('Soon')
  })

  it('drops a map from "Soon" once the backend serves it', () => {
    const inferno = { ...dust2, id: 3, code: 'de_inferno', displayName: 'Inferno' }
    render(<StartScreen maps={[dust2, inferno]} onStart={vi.fn()} />)

    const tile = screen.getByRole('button', { name: /Inferno/ })
    expect(tile).toHaveProperty('disabled', false)
    expect(tile.textContent).not.toContain('Soon')
  })

  it('cannot start before the maps have loaded', () => {
    render(<StartScreen maps={[]} onStart={vi.fn()} />)

    expect(screen.getByText('No map selected')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start game' })).toHaveProperty('disabled', true)
  })
})
