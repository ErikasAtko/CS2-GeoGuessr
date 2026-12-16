const STORAGE_KEY = 'cs2geo.mapPicks'

export function isMapCodeList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every((code) => typeof code === 'string' && code !== '')
}

export function saveMapPicks(mapCodes: string[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(mapCodes))
}

export function loadMapPicks(): string[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return isMapCodeList(saved) ? saved : null
  } catch {
    return null
  }
}
