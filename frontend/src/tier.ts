import type { TagVariant } from './components/Tag'

const TIER_VARIANTS = new Map<string, TagVariant>([
  ['Perfect', 'perfect'],
  ['Great', 'great'],
  ['Good', 'good'],
  ['Poor', 'poor'],
  ['Miss', 'miss'],
])

export function tierVariant(tier: string): TagVariant {
  return TIER_VARIANTS.get(tier) ?? 'default'
}
