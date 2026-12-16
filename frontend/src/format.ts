export function formatNumber(value: number) {
  return Math.round(value).toLocaleString('en-US')
}

export function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function normalizeJoinCode(input: string) {
  return input.replace(/[^a-z0-9]/gi, '').toUpperCase()
}

export function formatJoinCode(code: string) {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code
}

export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/)
  const initials = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  return initials.toUpperCase()
}
