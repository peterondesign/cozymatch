import { describe, expect, it } from 'vitest'
import { chooseOption, DECISIONS, startConversation, type ConversationState } from './engine'

const PROFILES = ['woman-brown-hair', 'man-glasses', 'woman-hoodie', 'man-beard', 'woman-bun', 'grandma-cardigan', 'young-man-side-part', 'woman-long-hair', 'grandpa-knit', 'young-man-high-top']

function findSeed(profileId: string, test: (s: ConversationState) => boolean): number {
  for (let seed = 1; seed < 5000; seed++) if (test(startConversation(profileId, seed))) return seed
  throw new Error('no matching seed')
}

/** Best achievable outcome from a state, searching every branch */
function bestOutcome(state: ConversationState): number {
  if (state.result) return state.result.multiplier
  return Math.max(...state.options.map(o => bestOutcome(chooseOption(state, o.id))))
}

describe('park conversation engine', () => {
  it('replays the same encounter from the same seed', () => {
    const a = startConversation('woman-bun', 42)
    const b = startConversation('woman-bun', 42)
    expect(a.npc.text).toBe(b.npc.text)
    expect(chooseOption(a, a.options[1].id)).toEqual(chooseOption(b, b.options[1].id))
  })

  it('offers three choices per decision and ends within three decisions', () => {
    for (const profile of PROFILES) {
      for (let seed = 1; seed < 40; seed++) {
        let state = startConversation(profile, seed)
        let decisions = 0
        while (!state.result) {
          expect(state.options).toHaveLength(3)
          expect(new Set(state.options.map(o => o.text)).size).toBe(3)
          state = chooseOption(state, state.options[(seed + decisions) % 3].id)
          decisions++
        }
        expect(decisions).toBeLessThanOrEqual(DECISIONS)
      }
    }
  })

  it('ends at once when an openly unreceptive person is pitched to', () => {
    const seed = findSeed('grandpa-knit', s => s.persona.personality === 'hostile' && s.options.some(o => o.intent === 'early-pitch'))
    const state = startConversation('grandpa-knit', seed)
    const result = chooseOption(state, state.options.find(o => o.intent === 'early-pitch')!.id).result
    expect(result?.outcome).toBe('poor')
    expect(result?.endedEarly).toBe(true)
  })

  it('treats stepping back from someone who wants to leave as a good read', () => {
    const seed = findSeed('young-man-side-part', s => s.persona.personality === 'busy' && s.persona.mood === 'rushed' && s.options.some(o => o.intent === 'excuse'))
    const state = startConversation('young-man-side-part', seed)
    const result = chooseOption(state, state.options.find(o => o.intent === 'excuse')!.id).result
    expect(result?.outcome).toBe('neutral')
    expect(result?.goodRead).toBe(true)
  })

  it('rewards reading people well far more than picking at random', () => {
    let randomExcellent = 0
    let randomPoor = 0
    let bestExcellent = 0
    let receptive = 0
    let runs = 0
    for (const profile of PROFILES) {
      for (let seed = 1; seed <= 60; seed++) {
        const start = startConversation(profile, seed * 31)
        let state = start
        let k = seed
        while (!state.result) {
          k = (k * 1103515245 + 12345) & 0x7fffffff
          state = chooseOption(state, state.options[k % 3].id)
        }
        runs++
        if (state.result!.outcome === 'excellent') randomExcellent++
        if (state.result!.outcome === 'poor') randomPoor++
        if (start.persona.receptive) {
          receptive++
          if (bestOutcome(start) === 2) bestExcellent++
        }
      }
    }
    expect(randomExcellent / runs).toBeLessThan(0.2)
    expect(randomPoor / runs).toBeGreaterThan(0.1)
    // When the café is welcome, a natural promotion is usually there to be found
    expect(bestExcellent / receptive).toBeGreaterThan(0.7)
  })
})
