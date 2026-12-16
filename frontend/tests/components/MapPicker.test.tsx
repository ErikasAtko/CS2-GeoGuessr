import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import MapPicker from '../../src/components/MapPicker'
import { MAP_CATALOG } from '../../src/mapCatalog'
import type { MapDto } from '../../src/types'
import { dust2, mirage } from '../helpers'

const inferno: MapDto = { ...dust2, id: 3, code: 'de_inferno', displayName: 'Inferno' }
const allTenLive: MapDto[] = MAP_CATALOG.map((map, i) => ({
  ...dust2,
  id: i + 1,
  code: map.code,
  displayName: map.displayName,
}))

function PickerWithState({ maps, initial = [] }: { maps: MapDto[]; initial?: string[] }) {
  const [selected, setSelected] = useState(initial)
  return <MapPicker maps={maps} selected={selected} rounds={5} onChange={setSelected} />
}

function expectSummary(title: string, detail?: string) {
  const status = screen.getByRole('status')
  expect(within(status).getByText(title)).toBeTruthy()
  if (detail) expect(within(status).getByText(detail)).toBeTruthy()
}

describe('MapPicker', () => {
  it('shows all ten maps in a fixed order', () => {
    render(<MapPicker maps={[dust2, mirage]} selected={[]} rounds={5} onChange={vi.fn()} />)

    const names = within(screen.getByRole('list', { name: 'Maps' }))
      .getAllByRole('button')
      .map((card) => card.textContent?.replace('Soon', ''))

    expect(names).toEqual([
      'Dust II',
      'Mirage',
      'Inferno',
      'Ancient',
      'Anubis',
      'Overpass',
      'Nuke',
      'Train',
      'Vertigo',
      'Cache',
    ])
  })

  it('toggles a live map on and off', () => {
    render(<PickerWithState maps={[dust2, mirage]} />)
    const dust2Card = screen.getByRole('button', { name: 'Dust II' })

    fireEvent.click(dust2Card)
    expect(dust2Card.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(dust2Card)
    expect(dust2Card.getAttribute('aria-pressed')).toBe('false')
  })

  it('reports the picks in map order, whatever order they were clicked in', () => {
    const onChange = vi.fn()
    render(<MapPicker maps={[dust2, mirage, inferno]} selected={['de_inferno']} rounds={5} onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Dust II' }))

    expect(onChange).toHaveBeenCalledWith(['de_dust2', 'de_inferno'])
  })

  it('shows maps the backend does not serve as Soon, and they cannot be picked', () => {
    const onChange = vi.fn()
    render(<MapPicker maps={[dust2, mirage]} selected={[]} rounds={5} onChange={onChange} />)

    const infernoCard = screen.getByRole('button', { name: /Inferno/ })
    expect(infernoCard).toHaveProperty('disabled', true)
    expect(infernoCard.textContent).toContain('Soon')

    fireEvent.click(infernoCard)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('makes a map pickable as soon as the backend serves it', () => {
    render(<MapPicker maps={[dust2, mirage, inferno]} selected={[]} rounds={5} onChange={vi.fn()} />)

    const infernoCard = screen.getByRole('button', { name: 'Inferno' })
    expect(infernoCard).toHaveProperty('disabled', false)
    expect(infernoCard.textContent).not.toContain('Soon')
  })

  it('shows a map the backend serves without locations as Soon, and it is left out of Select all', () => {
    const onChange = vi.fn()
    const emptyInferno: MapDto = { ...inferno, locationCount: 0 }
    render(<MapPicker maps={[dust2, mirage, emptyInferno]} selected={[]} rounds={5} onChange={onChange} />)

    const infernoCard = screen.getByRole('button', { name: /Inferno/ })
    expect(infernoCard).toHaveProperty('disabled', true)
    expect(infernoCard.textContent).toContain('Soon')

    fireEvent.click(screen.getByRole('button', { name: 'Select all' }))
    expect(onChange).toHaveBeenCalledWith(['de_dust2', 'de_mirage'])
  })

  it('selects only the live maps with Select all, then clears them with Clear all', () => {
    render(<PickerWithState maps={[dust2, mirage]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Select all' }))

    expect(screen.getByRole('button', { name: 'Dust II' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Mirage' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: /Inferno/ }).getAttribute('aria-pressed')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))

    expect(screen.getByRole('button', { name: 'Dust II' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: 'Select all' })).toBeTruthy()
  })

  it('cannot select all before the maps have loaded', () => {
    render(<MapPicker maps={[]} selected={[]} rounds={5} onChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Select all' })).toHaveProperty('disabled', true)
  })

  describe('summary', () => {
    it('asks for a pick when nothing is picked', () => {
      render(<MapPicker maps={[dust2, mirage]} selected={[]} rounds={5} onChange={vi.fn()} />)

      expectSummary('No maps picked', 'Pick at least one map to start')
    })

    it('names the one picked map', () => {
      render(<MapPicker maps={[dust2, mirage]} selected={['de_dust2']} rounds={5} onChange={vi.fn()} />)

      expectSummary('Dust II', 'All 5 rounds on Dust II')
    })

    it('joins several picks', () => {
      render(
        <MapPicker
          maps={[dust2, mirage, inferno]}
          selected={['de_dust2', 'de_mirage']}
          rounds={5}
          onChange={vi.fn()}
        />,
      )

      expectSummary('Dust II · Mirage', '5 rounds, each on a random map from your 2 picks')
    })

    it('says when every live map is picked', () => {
      render(<MapPicker maps={[dust2, mirage]} selected={['de_dust2', 'de_mirage']} rounds={5} onChange={vi.fn()} />)

      expectSummary('All live maps: Dust II · Mirage')
    })

    it('shortens more than four picks to three names and a count', () => {
      const picks = ['de_dust2', 'de_mirage', 'de_inferno', 'de_ancient', 'de_anubis']
      render(<MapPicker maps={allTenLive} selected={picks} rounds={5} onChange={vi.fn()} />)

      expectSummary('Dust II · Mirage · Inferno · +2 more', '5 rounds, each on a random map from your 5 picks')
    })

    it('ignores saved picks the backend no longer serves', () => {
      render(<MapPicker maps={[dust2, mirage]} selected={['de_dust2', 'de_nuke']} rounds={5} onChange={vi.fn()} />)

      expectSummary('Dust II', 'All 5 rounds on Dust II')
    })
  })

  it('shows the action it is given next to the summary', () => {
    render(
      <MapPicker
        maps={[dust2, mirage]}
        selected={[]}
        rounds={5}
        onChange={vi.fn()}
        action={<button type="button">Start game</button>}
      />,
    )

    expect(screen.getByRole('button', { name: 'Start game' })).toBeTruthy()
  })
})
