import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import LobbyRoom from '../../src/multiplayer/LobbyRoom'
import type { LobbyDto } from '../../src/multiplayer/types'

function lobbyWith(playerCount: number, readyIds: number[] = []): LobbyDto {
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
      isReady: i === 0 || readyIds.includes(i + 1),
      isHost: i === 0,
    })),
  }
}

interface RoomProps {
  lobby: LobbyDto
  playerId?: number
  onStartMatch?: () => void
  onSetReady?: (ready: boolean) => void
}

function Room({ lobby, playerId = 1, onStartMatch = () => {}, onSetReady = () => {} }: RoomProps) {
  return (
    <LobbyRoom
      lobby={lobby}
      playerId={playerId}
      maps={[]}
      isHost={playerId === 1}
      startingMatch={false}
      settingReady={false}
      error={null}
      onStartMatch={onStartMatch}
      onSetReady={onSetReady}
    />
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

  it.each([
    ['host alone', lobbyWith(1), 1, 'Need 2+ players', false, 'Invite someone to start'],
    ['host, some not ready', lobbyWith(4, [2]), 1, '2/4 ready', false, 'Waiting for Player 3, Player 4'],
    ['host, everyone ready', lobbyWith(3, [2, 3]), 1, 'Start game', true, 'Everyone is ready'],
    ['player not ready', lobbyWith(2), 2, 'Ready up', true, 'Press when you are ready'],
    ['player ready', lobbyWith(2, [2]), 2, 'Ready', true, 'Waiting for Player 1 to start'],
  ])('shows the right button for the %s', (_, lobby, playerId, label, enabled, line) => {
    render(<Room lobby={lobby} playerId={playerId} />)

    const button = screen.getByRole('button', { name: label }) as HTMLButtonElement
    expect(button.disabled).toBe(!enabled)
    expect(screen.getByText(line)).toBeTruthy()
  })

  it('starts the match when the host presses Start game', () => {
    const onStartMatch = vi.fn()
    render(<Room lobby={lobbyWith(2, [2])} onStartMatch={onStartMatch} />)

    fireEvent.click(screen.getByRole('button', { name: 'Start game' }))

    expect(onStartMatch).toHaveBeenCalledOnce()
  })

  it('readies a player up and lets them press again to un-ready', () => {
    const onSetReady = vi.fn()
    const { rerender } = render(<Room lobby={lobbyWith(2)} playerId={2} onSetReady={onSetReady} />)

    fireEvent.click(screen.getByRole('button', { name: 'Ready up' }))
    expect(onSetReady).toHaveBeenLastCalledWith(true)

    rerender(<Room lobby={lobbyWith(2, [2])} playerId={2} onSetReady={onSetReady} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ready' }))
    expect(onSetReady).toHaveBeenLastCalledWith(false)
  })
})
