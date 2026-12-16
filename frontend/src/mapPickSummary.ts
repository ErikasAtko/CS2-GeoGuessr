export const SEPARATOR = ' · '
const MAX_NAMES = 4
const NAMES_BEFORE_MORE = 3

export interface MapPickSummary {
  title: string
  detail: string
}

export function joinMapNames(names: string[]) {
  if (names.length <= MAX_NAMES) return names.join(SEPARATOR)
  return [...names.slice(0, NAMES_BEFORE_MORE), `+${names.length - NAMES_BEFORE_MORE} more`].join(SEPARATOR)
}

export function mapPickSummary(names: string[], allLivePicked: boolean, rounds: number): MapPickSummary {
  const roundsText = `${rounds} ${rounds === 1 ? 'round' : 'rounds'}`
  if (names.length === 0) return { title: 'No maps picked', detail: 'Pick at least one map to start' }
  if (names.length === 1) {
    const [name] = names
    return { title: name, detail: rounds === 1 ? `1 round on ${name}` : `All ${roundsText} on ${name}` }
  }
  const joined = joinMapNames(names)
  return {
    title: allLivePicked ? `All live maps: ${joined}` : joined,
    detail: `${roundsText}, each on a random map from your ${names.length} picks`,
  }
}
