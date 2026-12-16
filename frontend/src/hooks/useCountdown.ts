import { useEffect, useRef, useState } from 'react'

const TICK_MS = 250

export function useCountdown(deadline: Date | null, onExpire?: () => void) {
  const [now, setNow] = useState(() => Date.now())
  const onExpireRef = useRef(onExpire)

  useEffect(() => {
    onExpireRef.current = onExpire
  })

  useEffect(() => {
    if (!deadline) return
    const interval = setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline.getTime()) {
        clearInterval(interval)
        onExpireRef.current?.()
      }
    }, TICK_MS)
    return () => clearInterval(interval)
  }, [deadline])

  return deadline ? Math.max(0, Math.ceil((deadline.getTime() - now) / 1000)) : null
}
