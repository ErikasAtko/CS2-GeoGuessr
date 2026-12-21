import { HubConnectionBuilder, HubConnectionState, type HubConnection, type IRetryPolicy } from '@microsoft/signalr'
import { describe, expect, it, vi } from 'vitest'
import { createConnection, joinLobbyGroup } from '../../src/multiplayer/connection'

function fakeConnection(state: HubConnectionState) {
  let onReconnected: () => void = () => {}
  const connection = {
    state,
    start: vi.fn().mockResolvedValue(undefined),
    invoke: vi.fn().mockResolvedValue(undefined),
    onreconnected: (callback: () => void) => {
      onReconnected = callback
    },
  }
  return { connection, reconnect: () => onReconnected() }
}

describe('multiplayer hub connection', () => {
  it('connects to the backend hub without starting it yet', () => {
    const connection = createConnection()

    expect(connection.baseUrl).toBe('http://localhost:5080/hubs/multiplayer')
    expect(connection.state).toBe(HubConnectionState.Disconnected)
  })

  // SignalR's default gives up after 42 seconds, which leaves the player on a screen that never updates again.
  it('keeps trying to reconnect however long the connection is gone', () => {
    const withReconnect = vi.spyOn(HubConnectionBuilder.prototype, 'withAutomaticReconnect')
    createConnection()
    const policy = withReconnect.mock.calls[0][0] as unknown as IRetryPolicy
    const delayAfter = (previousRetryCount: number) =>
      policy.nextRetryDelayInMilliseconds({ previousRetryCount, elapsedMilliseconds: 0, retryReason: new Error() })

    expect(delayAfter(0)).toBe(0)
    expect(delayAfter(4)).toBe(10_000)
    expect(delayAfter(500)).toBe(10_000)
  })

  it('starts a disconnected connection, then subscribes it to the lobby', async () => {
    const { connection } = fakeConnection(HubConnectionState.Disconnected)

    await joinLobbyGroup(connection as unknown as HubConnection, 7, 'token-1')

    expect(connection.start).toHaveBeenCalledOnce()
    expect(connection.invoke).toHaveBeenCalledWith('JoinLobbyGroup', 7, 'token-1')
  })

  it('does not start a connection that is already running', async () => {
    const { connection } = fakeConnection(HubConnectionState.Connected)

    await joinLobbyGroup(connection as unknown as HubConnection, 7, 'token-1')

    expect(connection.start).not.toHaveBeenCalled()
  })

  // A reconnected client gets a new connection id that is in no group, so without this it would
  // silently stop getting lobby and match updates.
  it('subscribes to the lobby again after every reconnect', async () => {
    const { connection, reconnect } = fakeConnection(HubConnectionState.Disconnected)
    await joinLobbyGroup(connection as unknown as HubConnection, 7, 'token-1')

    reconnect()
    reconnect()

    expect(connection.invoke).toHaveBeenCalledTimes(3)
    expect(connection.invoke).toHaveBeenLastCalledWith('JoinLobbyGroup', 7, 'token-1')
  })

  it('tells the caller once it has subscribed again after a reconnect', async () => {
    const { connection, reconnect } = fakeConnection(HubConnectionState.Disconnected)
    const onRejoined = vi.fn()
    await joinLobbyGroup(connection as unknown as HubConnection, 7, 'token-1', onRejoined)
    expect(onRejoined).not.toHaveBeenCalled()

    reconnect()

    await vi.waitFor(() => expect(onRejoined).toHaveBeenCalledOnce())
  })
})
