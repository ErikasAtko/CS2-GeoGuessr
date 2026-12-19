export function formatNumber(value: number) {
  return Math.round(value).toLocaleString('en-US')
}

const ORDINAL_SUFFIXES = new Map([
  [1, 'st'],
  [2, 'nd'],
  [3, 'rd'],
])

export function formatOrdinal(place: number) {
  const teen = Math.floor(place / 10) % 10 === 1
  return `${place}${(!teen && ORDINAL_SUFFIXES.get(place % 10)) || 'th'}`
}

function twoDigits(value: number) {
  return String(value).padStart(2, '0')
}

export function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${twoDigits(seconds)}`
}

export function normalizeJoinCode(input: string) {
  return input.replace(/[^a-z0-9]/gi, '').toUpperCase()
}

export function formatJoinCode(code: string) {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code
}

// The server takes guest nicknames and account usernames up to this long.
export const PLAYER_NAME_MAX_LENGTH = 32

export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/)
  const initials = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)
  return initials.toUpperCase()
}

export function formatMatchTime(finishedAt: Date, now = new Date()) {
  const time = `${twoDigits(finishedAt.getHours())}:${twoDigits(finishedAt.getMinutes())}`
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (finishedAt.toDateString() === now.toDateString()) return `Today, ${time}`
  if (finishedAt.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`
  const month = finishedAt.toLocaleString('en-US', { month: 'short' })
  const year = finishedAt.getFullYear() === now.getFullYear() ? '' : ` ${finishedAt.getFullYear()}`
  return `${finishedAt.getDate()} ${month}${year}, ${time}`
}
