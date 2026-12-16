import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import LobbyRoom from '../../src/multiplayer/LobbyRoom'
import type { LobbyDto } from '../../src/multiplayer/types'

function lobbyWith(playerCount: number): LobbyDto {
  return {
    id: 7,
    joinCode: 'K7Q2XM',
    status: 'Waiting',
    mapCode: 'de_dust2',
    roundCount: 5,
    maxPlayers: 8,
    members: Array.from({ length: playerCount }, (_, i) => ({
      playerId: i + 1,
      nickname: `Player ${i + 1}`,
      isReady: false,
      isHost: i === 0,
    })),
  }
}

function Room({ lobby }: { lobby: LobbyDto }) {
  return (
    <LobbyRoom lobby={lobby} playerId={1} maps={[]} isHost startingMatch={false} error={null} onStartMatch={() => {}} />
  )
}

describe('LobbyRoom', () => {
  it('keeps an Invite seat while the lobby has room and fits 8 players without it', () => {
    const { rerender } = render(<Room lobby={lobbyWith(7)} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(8)
    expect(screen.getByRole('button', { name: 'Invite' })).toBeTruthy()

    rerender(<Room lobby={lobbyWith(8)} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(8)
    expect(screen.queryByRole('button', { name: 'Invite' })).toBeNull()
  })

  it('shows the code to share by hand when the browser cannot copy', () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    render(<Room lobby={lobbyWith(2)} />)

    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }))

    expect(screen.getByRole('button', { name: "Couldn't copy, share K7Q-2XM" })).toBeTruthy()
  })
})
