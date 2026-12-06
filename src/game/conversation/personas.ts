/**
 * Hidden conversational make-up of park visitors. None of this is shown to the player: they learn
 * it from what people say. Each encounter rolls a fresh persona from the character's tendencies, so
 * the same neighbour can be chatty one day and rushed the next.
 */

export type Personality =
  | 'friendly'
  | 'reserved'
  | 'busy'
  | 'curious'
  | 'sceptical'
  | 'enthusiastic'
  | 'indifferent'
  | 'hostile'

export type Interest =
  | 'gardening'
  | 'fashion'
  | 'food'
  | 'fitness'
  | 'relaxation'
  | 'tea'
  | 'work'
  | 'local'
  | 'wellness'

export type Mood = 'bright' | 'calm' | 'rushed' | 'weary' | 'guarded'

export interface Persona {
  personality: Personality
  /** The first interest is what they are doing right now; the second comes out if they open up. */
  interests: [Interest, Interest]
  mood: Mood
  /** Whether a matcha café is something they would genuinely welcome today */
  receptive: boolean
}

export const ALL_INTERESTS: Interest[] = ['gardening', 'fashion', 'food', 'fitness', 'relaxation', 'tea', 'work', 'local', 'wellness']
const ALL_PERSONALITIES: Personality[] = ['friendly', 'reserved', 'busy', 'curious', 'sceptical', 'enthusiastic', 'indifferent', 'hostile']

interface Tendency {
  personalities: Partial<Record<Personality, number>>
  interests: Interest[]
}

/** Per-character leanings, keyed by character profile id. */
const TENDENCIES: Record<string, Tendency> = {
  'woman-brown-hair': { personalities: { friendly: 3, curious: 2, busy: 1 }, interests: ['fashion', 'food', 'tea'] },
  'man-glasses': { personalities: { sceptical: 3, busy: 2, curious: 1 }, interests: ['work', 'tea', 'local'] },
  'woman-hoodie': { personalities: { reserved: 3, indifferent: 2, friendly: 1 }, interests: ['relaxation', 'fitness', 'fashion'] },
  'man-beard': { personalities: { enthusiastic: 3, friendly: 2, busy: 1 }, interests: ['food', 'local', 'fitness'] },
  'woman-bun': { personalities: { enthusiastic: 2, curious: 2, friendly: 1 }, interests: ['wellness', 'gardening', 'tea'] },
  'grandma-cardigan': { personalities: { friendly: 3, reserved: 2, sceptical: 1 }, interests: ['gardening', 'local', 'tea'] },
  'young-man-side-part': { personalities: { busy: 3, curious: 2, sceptical: 1 }, interests: ['work', 'fitness', 'food'] },
  'woman-long-hair': { personalities: { curious: 3, sceptical: 2, reserved: 1 }, interests: ['wellness', 'fashion', 'food'] },
  'grandpa-knit': { personalities: { reserved: 2, sceptical: 2, hostile: 1 }, interests: ['gardening', 'relaxation', 'local'] },
  'young-man-high-top': { personalities: { indifferent: 2, enthusiastic: 2, hostile: 1 }, interests: ['fitness', 'fashion', 'food'] },
}

const MOODS_BY_PERSONALITY: Record<Personality, Partial<Record<Mood, number>>> = {
  friendly: { bright: 3, calm: 3, weary: 1, rushed: 1 },
  reserved: { calm: 3, guarded: 2, weary: 1 },
  busy: { rushed: 4, weary: 1, calm: 1 },
  curious: { bright: 3, calm: 2, rushed: 1 },
  sceptical: { guarded: 3, calm: 2, weary: 1 },
  enthusiastic: { bright: 4, calm: 1, rushed: 1 },
  indifferent: { weary: 2, calm: 2, guarded: 1 },
  hostile: { guarded: 3, rushed: 1, weary: 1 },
}

const BASE_OPENNESS: Record<Personality, number> = {
  friendly: 0.62,
  reserved: 0.42,
  busy: 0.3,
  curious: 0.66,
  sceptical: 0.36,
  enthusiastic: 0.8,
  indifferent: 0.16,
  hostile: 0,
}

const MOOD_OPENNESS: Record<Mood, number> = { bright: 0.12, calm: 0.04, rushed: -0.18, weary: -0.08, guarded: -0.12 }

/** Interests where a matcha cart is an easy fit */
const CAFE_FRIENDLY: Interest[] = ['tea', 'food', 'wellness', 'relaxation', 'local']

/** Small deterministic PRNG so encounters can be replayed in tests */
export function createRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function pickWeighted<T extends string>(weights: Partial<Record<T, number>>, rng: () => number): T {
  const entries = Object.entries(weights) as [T, number][]
  const total = entries.reduce((sum, [, w]) => sum + w, 0)
  let roll = rng() * total
  for (const [key, w] of entries) {
    roll -= w
    if (roll <= 0) return key
  }
  return entries[entries.length - 1][0]
}

export function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length) % items.length]
}

export function rollPersona(profileId: string, rng: () => number): Persona {
  const tendency = TENDENCIES[profileId] ?? { personalities: { friendly: 1, reserved: 1, curious: 1 }, interests: ALL_INTERESTS.slice(0, 3) }
  // Now and then anyone can surprise you
  const personality = rng() < 0.15 ? pick(ALL_PERSONALITIES, rng) : pickWeighted(tendency.personalities, rng)
  const mood = pickWeighted(MOODS_BY_PERSONALITY[personality], rng)

  const pool = rng() < 0.2 ? [...tendency.interests, pick(ALL_INTERESTS, rng)] : [...tendency.interests]
  const lead = pick(pool, rng)
  const rest = pool.filter(interest => interest !== lead)
  const second = rest.length ? pick(rest, rng) : pick(ALL_INTERESTS.filter(i => i !== lead), rng)

  let openness = BASE_OPENNESS[personality] + MOOD_OPENNESS[mood]
  if (CAFE_FRIENDLY.includes(lead) || CAFE_FRIENDLY.includes(second)) openness += 0.14
  const receptive = personality !== 'hostile' && rng() < Math.max(0, Math.min(0.95, openness))

  return { personality, interests: [lead, second], mood, receptive }
}
