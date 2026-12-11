import { useEffect, useRef, useState } from 'react'
import { ApiError, getAccount, logIn, logOut, register } from '../api'
import { joinSession } from '../sessionTabs'
import type { AuthSessionDto } from '../types'

const STORAGE_KEY = 'cs2geo.account'

function read(storage: Storage): AuthSessionDto | null {
  const raw = storage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as Partial<AuthSessionDto> | null
    return typeof saved?.token === 'string' && typeof saved.username === 'string' ? (saved as AuthSessionDto) : null
  } catch {
    return null
  }
}

// Each tab has its own login in sessionStorage, like the guest identity, so two tabs can be two players.
// localStorage remembers the latest login for new tabs and the next visit.
function loadAccount(): AuthSessionDto | null {
  const account = read(sessionStorage) ?? read(localStorage)
  if (account) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(account))
  return account
}

// Owns who is logged in: the session from the backend, remembered in this browser.
export function useAccount() {
  const [account, setAccount] = useState(loadAccount)
  const sessionRef = useRef<ReturnType<typeof joinSession> | null>(null)
  const token = account?.token

  useEffect(() => {
    if (!token) return
    const session = joinSession(token)
    sessionRef.current = session
    return session.leave
  }, [token])

  const remember = (session: AuthSessionDto) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    setAccount(session)
  }

  // Only that session: another tab may have logged in to a different account, and by the time the
  // backend rejects an old session, this tab may have logged in again.
  const forget = (endedToken: string) => {
    for (const storage of [sessionStorage, localStorage]) {
      if (read(storage)?.token === endedToken) storage.removeItem(STORAGE_KEY)
    }
    setAccount((current) => (current?.token === endedToken ? null : current))
  }

  // The stored session may have expired or been ended since the last visit. Only a 401 says so: with
  // the server down the player stays logged in.
  useEffect(() => {
    if (!token) return
    getAccount(token).catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) forget(token)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Logs out this tab. The backend's session ends with the last tab that uses it.
  const endSession = async (endedToken: string) => {
    const session = sessionRef.current
    session?.leave()
    forget(endedToken)
    if (!session || (await session.wasLast())) await logOut(endedToken)
  }

  return {
    account,
    logIn: async (email: string, password: string) => remember(await logIn(email, password)),
    register: async (email: string, username: string, password: string) =>
      remember(await register(email, username, password)),
    logOut: () => {
      // Logged out here whatever the backend says; an unreachable one lets the session expire by itself.
      if (token) endSession(token).catch(() => {})
    },
  }
}
