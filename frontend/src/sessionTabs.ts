/**
 * Marks this tab as using a session, through a Web Lock that every tab with the same session shares.
 * A new tab starts with the login of the tabs before it, so ending the session as soon as one of them
 * logs out would leave the others logged in to nothing.
 */
export function joinSession(token: string) {
  // Missing outside https and localhost. Each tab then counts as the only one, so logging out always works.
  const locks = navigator.locks as LockManager | undefined
  const name = `cs2geo.session.${token}`

  let leave = () => {}
  const left = new Promise<void>((resolve) => (leave = resolve))
  const released = locks?.request(name, { mode: 'shared' }, () => left)

  return {
    leave,
    /** After leaving: whether no other tab uses the session any more. */
    wasLast: async () => {
      if (!locks) return true
      await released
      return locks.request(name, { ifAvailable: true }, (lock) => lock !== null)
    },
  }
}
