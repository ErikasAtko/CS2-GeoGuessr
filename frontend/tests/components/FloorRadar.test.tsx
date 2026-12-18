import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import FloorRadar from '../../src/components/FloorRadar'
import type { MapFloor } from '../../src/mapCatalog'
import { radarBox } from '../helpers'

const floors: MapFloor[] = [
  { name: 'Upper', minimapUrl: '/radar/upper.png' },
  { name: 'Lower', minimapUrl: '/radar/lower.png' },
]

const radar = () => screen.getByAltText('Minimap')
const tab = (name: string) => screen.getByRole('tab', { name: new RegExp(name) })

describe('FloorRadar', () => {
  it('shows the radar of the floor whose tab is clicked', () => {
    render(<FloorRadar floors={floors} pin={null} onPin={vi.fn()} />)

    expect(radar().getAttribute('src')).toBe('/radar/upper.png')

    fireEvent.click(tab('Lower'))

    expect(radar().getAttribute('src')).toBe('/radar/lower.png')
    expect(tab('Lower').getAttribute('aria-selected')).toBe('true')
    expect(tab('Upper').getAttribute('aria-selected')).toBe('false')
  })

  it('puts the pin on the floor that is shown', () => {
    const onPin = vi.fn()
    render(<FloorRadar floors={floors} pin={null} onPin={onPin} />)

    fireEvent.click(tab('Lower'))
    radarBox(radar().parentElement!)
    fireEvent.click(radar().parentElement!, { clientX: 30, clientY: 60 })

    expect(onPin).toHaveBeenCalledExactlyOnceWith({ x: 0.3, y: 0.6, floor: 1 })
  })

  it('takes no clicks when it has no onPin, so a locked guess cannot move', () => {
    render(<FloorRadar floors={floors} pin={{ x: 0.3, y: 0.6, floor: 0 }} />)
    radarBox(radar().parentElement!)

    fireEvent.click(radar().parentElement!, { clientX: 80, clientY: 10 })

    expect(radar().parentElement!.className).not.toContain('minimap-clickable')
  })

  it("marks the pin's tab and points to it only from the other floor", () => {
    render(<FloorRadar floors={floors} pin={{ x: 0.3, y: 0.6, floor: 0 }} onPin={vi.fn()} />)

    expect(within(tab('Upper')).getByRole('img', { name: 'Your pin' })).toBeTruthy()
    expect(within(tab('Lower')).queryByRole('img', { name: 'Your pin' })).toBeNull()
    expect(screen.queryByText('Your pin is on the Upper floor')).toBeNull()

    fireEvent.click(tab('Lower'))

    expect(screen.getByText('Your pin is on the Upper floor')).toBeTruthy()
  })

  it('shows no floor tabs on a map with one floor', () => {
    render(<FloorRadar floors={[floors[0]]} pin={null} onPin={vi.fn()} />)

    expect(screen.queryByRole('tablist')).toBeNull()
  })
})
