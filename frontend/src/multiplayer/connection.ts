import * as signalR from '@microsoft/signalr'
import { BASE_URL } from '../api'

const FIRST_RETRY_DELAYS_MS = [0, 2000, 5000]
const RETRY_DELAY_MS = 10_000

// SignalR's own schedule gives up after 42 seconds, and the player would be left on a screen that never updates
// again. This one keeps trying until the connection is stopped.
const keepRetrying: signalR.IRetryPolicy = {
  nextRetryDelayInMilliseconds: ({ previousRetryCount }) => FIRST_RETRY_DELAYS_MS[previousRetryCount] ?? RETRY_DELAY_MS,
}

/** One hub connection per browser tab, subscribed to a single lobby's broadcast group. */
export function createConnection(): signalR.HubConnection {
  return new signalR.HubConnectionBuilder()
    .withUrl(`${BASE_URL}/hubs/multiplayer`)
    .withAutomaticReconnect(keepRetrying)
    .build()
}

/**
 * Starts the connection and subscribes it to the lobby's group, and re-subscribes after every
 * automatic reconnect: a reconnected client gets a new connection id that isn't in any group,
 * so without this it would silently stop receiving lobby and match updates. `onRejoined` runs once
 * it has, to catch up on what happened while the connection was gone.
 */
export async function joinLobbyGroup(
  connection: signalR.HubConnection,
  lobbyId: number,
  guestToken: string,
  onRejoined: () => void = () => {},
) {
  connection.onreconnected(() => {
    connection
      .invoke('JoinLobbyGroup', lobbyId, guestToken)
      .then(onRejoined)
      .catch(() => {})
  })
  if (connection.state === signalR.HubConnectionState.Disconnected) await connection.start()
  await connection.invoke('JoinLobbyGroup', lobbyId, guestToken)
}
