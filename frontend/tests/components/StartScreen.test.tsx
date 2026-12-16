import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import StartScreen from '../../src/components/StartScreen'
import type { MapDto } from '../../src/types'
import { dust2, mirage } from '../helpers'

const startButton = () => screen.getByRole('button', { name: 'Start game' })
const isPicked = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true'

describe('StartScreen', () => {
  it('picks every live map the first time', () => {
    const onStart = vi.fn()
    render(<StartScreen maps={[dust2, mirage]} onStart={onStart} />)

    fireEvent.click(startButton())

    expect(onStart).toHaveBeenCalledWith(['de_dust2', 'de_mirage'])
  })

  it('starts with the maps the player picked', () => {
    const onStart = vi.fn()
    render(<StartScreen maps={[dust2, mirage]} onStart={onStart} />)

    fireEvent.click(screen.getByRole('button', { name: 'Mirage' }))
    fireEvent.click(startButton())

    expect(onStart).toHaveBeenCalledWith(['de_dust2'])
  })

  it('cannot start with no maps picked', () => {
    const onStart = vi.fn()
    render(<StartScreen maps={[dust2, mirage]} onStart={onStart} />)

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(startButton()).toHaveProperty('disabled', true)
    fireEvent.click(startButton())
    expect(onStart).not.toHaveBeenCalled()
  })

  it('cannot start before the maps have loaded', () => {
    render(<StartScreen maps={[]} onStart={vi.fn()} />)

    expect(startButton()).toHaveProperty('disabled', true)
  })

  it('remembers the picks of the last game started', () => {
    const { unmount } = render(<StartScreen maps={[dust2, mirage]} onStart={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Dust II' }))
    fireEvent.click(startButton())
    unmount()

    render(<StartScreen maps={[dust2, mirage]} onStart={vi.fn()} />)

    expect(isPicked('Mirage')).toBe(true)
    expect(isPicked('Dust II')).toBe(false)
  })

  it('drops remembered picks that are no longer live', () => {
    localStorage.setItem('cs2geo.mapPicks', JSON.stringify(['de_nuke', 'de_mirage']))
    const onStart = vi.fn()
    render(<StartScreen maps={[dust2, mirage]} onStart={onStart} />)

    fireEvent.click(startButton())

    expect(onStart).toHaveBeenCalledWith(['de_mirage'])
  })

  it('falls back to every live map when none of the remembered picks are live anymore', () => {
    localStorage.setItem('cs2geo.mapPicks', JSON.stringify(['de_nuke', 'de_vertigo']))
    const onStart = vi.fn()
    render(<StartScreen maps={[dust2, mirage]} onStart={onStart} />)

    fireEvent.click(startButton())
    expect(onStart).toHaveBeenCalledWith(['de_dust2', 'de_mirage'])

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(startButton()).toHaveProperty('disabled', true)
  })

  it('shows a map the backend has no locations for as Soon', () => {
    const inferno: MapDto = { ...dust2, id: 3, code: 'de_inferno', displayName: 'Inferno', locationCount: 0 }
    render(<StartScreen maps={[dust2, mirage, inferno]} onStart={vi.fn()} />)

    expect(screen.getByRole('button', { name: /Inferno/ })).toHaveProperty('disabled', true)
  })
})
