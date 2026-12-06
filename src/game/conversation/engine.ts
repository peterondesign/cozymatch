import { type ConversationOutcomeKind, OUTCOME_MULTIPLIER } from '../goldBoost'
import { COOL_REPLIES, FAREWELLS, GENERIC, INSIGHTS, INTEREST_LINES, NEUTRAL_REPLIES, STEP3_LINES } from './content'
import { ALL_INTERESTS, createRng, pick, pickWeighted, rollPersona, type Interest, type Persona, type Personality } from './personas'

/**
 * Three-decision park conversations: find common ground, discover whether the café is welcome,
 * then act on it. Every option is phrased to sound reasonable; what makes one better is how it
 * fits this person's hidden personality, mood, interests and openness today.
 */

export type Intent =
  // Decision 1: common ground
  | 'ask'
  | 'relate'
  | 'pleasantry'
  | 'early-pitch'
  | 'off-topic'
  | 'excuse'
  // Decision 2: opportunity
  | 'probe'
  | 'mention'
  | 'hard-sell'
  | 'drift'
  | 'offer-exit'
  // Decision 3: act
  | 'invite'
  | 'door-open'
  | 'farewell'
  | 'push'
  | 'linger'

export type NpcGesture = 'talk' | 'listen' | 'nod' | 'happy' | 'confused' | 'disappointed' | 'goodbye'

export interface NpcLine {
  text: string
  gesture: NpcGesture
}

export interface DialogueOption {
  id: string
  text: string
  intent: Intent
  topic?: Interest
}

export interface ConversationResult {
  outcome: ConversationOutcomeKind
  multiplier: number
  /** They liked what they heard and set off towards the café */
  headsToCafe: boolean
  /** A good social read, even without a sale; counts towards conversation goals */
  goodRead: boolean
  endedEarly: boolean
  insight: string
}

export interface ConversationState {
  profileId: string
  persona: Persona
  seed: number
  /** The decision being made: 0, 1 or 2 */
  step: number
  rapport: number
  pressure: number
  cafeMentioned: boolean
  /** They said they would like a drink or somewhere to sit */
  opportunity: boolean
  history: Intent[]
  npc: NpcLine
  options: DialogueOption[]
  result: ConversationResult | null
}

export const DECISIONS = 3

type ByPersonality = Record<Personality, number>

const ASK: ByPersonality = { friendly: 2, reserved: 0, busy: -1, curious: 2, sceptical: 1, enthusiastic: 2, indifferent: 0, hostile: -1 }
const RELATE: ByPersonality = { friendly: 2, reserved: 1, busy: 0, curious: 1, sceptical: 2, enthusiastic: 1, indifferent: 0, hostile: -1 }
const PLEASANTRY: ByPersonality = { friendly: 1, reserved: 1, busy: 1, curious: 0, sceptical: 0, enthusiastic: 1, indifferent: 0, hostile: 0 }
const OFF_TOPIC: ByPersonality = { friendly: 0, reserved: 0, busy: -1, curious: 0, sceptical: -1, enthusiastic: 0, indifferent: -1, hostile: -1 }
const PROBE: ByPersonality = { friendly: 1, reserved: 0, busy: -1, curious: 1, sceptical: 1, enthusiastic: 1, indifferent: -1, hostile: -2 }
const DRIFT: ByPersonality = { friendly: 1, reserved: 1, busy: -1, curious: 0, sceptical: 0, enthusiastic: 1, indifferent: 0, hostile: -1 }
// Business talk lands differently depending on whether they would welcome it: [open, closed]
const EARLY_PITCH: Record<Personality, [number, number]> = {
  friendly: [1, -1], reserved: [-1, -1], busy: [1, -1], curious: [1, 0], sceptical: [-1, -2], enthusiastic: [2, 0], indifferent: [0, -1], hostile: [-2, -2],
}
const MENTION: Record<Personality, [number, number]> = {
  friendly: [2, 0], reserved: [1, 0], busy: [2, -1], curious: [2, 0], sceptical: [1, -1], enthusiastic: [2, 0], indifferent: [1, -1], hostile: [-2, -2],
}
const HARD_SELL: Record<Personality, [number, number]> = {
  friendly: [-1, -2], reserved: [-2, -2], busy: [-1, -2], curious: [-1, -2], sceptical: [-3, -3], enthusiastic: [0, -1], indifferent: [-2, -2], hostile: [-3, -3],
}

const isHurried = (p: Persona) => p.mood === 'rushed' || p.personality === 'busy'

/** People who would rather be on their way: offering to let them go is the right read */
function wantsOut(p: Persona, rapport: number) {
  return p.personality === 'hostile' || p.personality === 'indifferent' || p.mood === 'rushed' || p.mood === 'guarded'
    || p.personality === 'busy' || (!p.receptive && rapport < 1)
}

function effectOf(option: DialogueOption, state: ConversationState): { rapport: number; pressure: number } {
  const p = state.persona
  const open = p.receptive ? 0 : 1
  let rapport = 0
  let pressure = 0
  switch (option.intent) {
    case 'ask':
      rapport = ASK[p.personality]
      break
    case 'relate':
      rapport = RELATE[p.personality]
      break
    case 'pleasantry':
      rapport = PLEASANTRY[p.personality]
      break
    case 'off-topic':
      // Guessing their other passion still lands; a wrong guess just falls flat
      rapport = option.topic === p.interests[1] ? Math.max(0, ASK[p.personality] - 1) + 0.5 : OFF_TOPIC[p.personality]
      break
    case 'early-pitch':
      rapport = EARLY_PITCH[p.personality][open]
      pressure = 1
      break
    case 'probe':
      rapport = PROBE[p.personality]
      break
    case 'drift':
      rapport = DRIFT[p.personality]
      break
    case 'mention':
      rapport = MENTION[p.personality][open]
      // Talking business before any rapport feels abrupt, unless they like it direct
      if (state.rapport < 0.5 && p.personality !== 'busy' && p.personality !== 'enthusiastic') rapport -= 1
      pressure = p.receptive ? 0.5 : 1
      break
    case 'hard-sell':
      rapport = HARD_SELL[p.personality][open]
      pressure = 2
      break
    case 'excuse':
    case 'offer-exit':
      rapport = 0.5
      break
    default:
      break
  }
  if (p.mood === 'rushed' && (option.intent === 'ask' || option.intent === 'probe' || option.intent === 'drift')) rapport -= 1
  if (p.mood === 'guarded' && (option.intent === 'ask' || option.intent === 'probe')) rapport -= 1
  if (p.mood === 'weary' && (option.intent === 'early-pitch' || option.intent === 'hard-sell')) rapport -= 1
  if (p.mood === 'bright' && rapport > 0) rapport += 0.5
  return { rapport, pressure }
}

function walksOff(state: ConversationState): boolean {
  const p = state.persona
  if (p.personality === 'hostile') return state.pressure >= 1 || state.rapport <= -2
  if (p.personality === 'indifferent' || p.mood === 'rushed' || p.mood === 'guarded') return state.pressure >= 2 || state.rapport <= -2
  return state.pressure >= 3 || state.rapport <= -3
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function option(step: number, intent: Intent, text: string, topic?: Interest): DialogueOption {
  return { id: `${step}-${intent}`, text, intent, topic }
}

function firstOptions(persona: Persona, rng: () => number): DialogueOption[] {
  const lead = INTEREST_LINES[persona.interests[0]]
  // One option always engages with what they actually said
  const core = rng() < 0.5 ? option(0, 'ask', pick(lead.ask, rng)) : option(0, 'relate', pick(lead.relate, rng))
  const otherTopic = rng() < 0.5 ? persona.interests[1] : pick(ALL_INTERESTS.filter(i => !persona.interests.includes(i)), rng)
  const pool: Record<string, number> = {
    [core.intent === 'ask' ? 'relate' : 'ask']: 2.5,
    pleasantry: 2,
    'early-pitch': 2,
    'off-topic': 1.5,
    excuse: 1.5,
  }
  const picked = new Set<string>()
  while (picked.size < 2) picked.add(pickWeighted(pool, rng))
  const extras = [...picked].map(intent => {
    switch (intent) {
      case 'ask':
        return option(0, 'ask', pick(lead.ask, rng))
      case 'relate':
        return option(0, 'relate', pick(lead.relate, rng))
      case 'pleasantry':
        return option(0, 'pleasantry', pick(GENERIC.pleasantry, rng))
      case 'early-pitch':
        return option(0, 'early-pitch', pick(GENERIC.earlyPitch, rng))
      case 'off-topic':
        return option(0, 'off-topic', INTEREST_LINES[otherTopic].offTopic, otherTopic)
      default:
        return option(0, 'excuse', pick(GENERIC.excuse, rng))
    }
  })
  return shuffle([core, ...extras], rng)
}

function secondOptions(state: ConversationState, rng: () => number): DialogueOption[] {
  const lead = INTEREST_LINES[state.persona.interests[0]]
  const first = state.cafeMentioned
    ? option(1, 'probe', pick(GENERIC.probe, rng))
    : option(1, 'mention', pick(lead.bridge, rng))
  const pool: Record<string, number> = { probe: 3, drift: 2, 'offer-exit': 2, 'hard-sell': 1.5 }
  if (state.cafeMentioned) delete pool.probe
  const picked = new Set<string>()
  while (picked.size < 2) picked.add(pickWeighted(pool, rng))
  const extras = [...picked].map(intent => {
    switch (intent) {
      case 'probe':
        return option(1, 'probe', pick(GENERIC.probe, rng))
      case 'drift':
        return option(1, 'drift', pick(GENERIC.drift, rng))
      case 'offer-exit':
        return option(1, 'offer-exit', pick(GENERIC.offerExit, rng))
      default:
        return option(1, 'hard-sell', pick(GENERIC.hardSell, rng))
    }
  })
  return shuffle([first, ...extras], rng)
}

function thirdOptions(state: ConversationState, rng: () => number): DialogueOption[] {
  const lead = INTEREST_LINES[state.persona.interests[0]]
  const set = [
    option(2, 'invite', pick(lead.invite, rng)),
    option(2, 'door-open', pick(GENERIC.doorOpen, rng)),
    option(2, 'farewell', pick(GENERIC.farewell, rng)),
  ]
  if (rng() < 0.4) {
    const swap = rng() < 0.5 ? option(2, 'push', pick(GENERIC.push, rng)) : option(2, 'linger', pick(GENERIC.linger, rng))
    set[rng() < 0.5 ? 1 : 2] = swap
  }
  return shuffle(set, rng)
}

function tier(rapport: number): 'warm' | 'neutral' | 'cool' {
  return rapport >= 2 ? 'warm' : rapport >= 0.5 ? 'neutral' : 'cool'
}

function replyAfterFirst(state: ConversationState, chosen: DialogueOption, rng: () => number): NpcLine {
  const p = state.persona
  const lead = INTEREST_LINES[p.interests[0]]
  if (chosen.intent === 'excuse') return { text: pick(STEP3_LINES.staying, rng), gesture: 'happy' }
  if (chosen.intent === 'early-pitch') {
    if (p.receptive && (p.personality === 'enthusiastic' || p.personality === 'curious' || p.personality === 'busy')) {
      return { text: pick(STEP3_LINES.interested, rng), gesture: 'happy' }
    }
    if (p.receptive) return { text: pick(STEP3_LINES.hesitant, rng), gesture: 'confused' }
    return { text: pick(tier(state.rapport) === 'cool' ? COOL_REPLIES[p.personality] : STEP3_LINES.pressured, rng), gesture: 'confused' }
  }
  if (chosen.intent === 'off-topic' && chosen.topic === p.interests[1] && state.rapport >= 0.5) {
    const second = INTEREST_LINES[p.interests[1]]
    return { text: pick(p.receptive ? second.revealOpen : second.revealPolite, rng), gesture: 'talk' }
  }
  switch (tier(state.rapport)) {
    case 'warm':
      return { text: pick(p.receptive ? lead.revealOpen : lead.revealPolite, rng), gesture: 'talk' }
    case 'neutral':
      return { text: pick(NEUTRAL_REPLIES[p.personality], rng), gesture: 'nod' }
    default:
      return { text: pick(COOL_REPLIES[p.personality], rng), gesture: 'confused' }
  }
}

function replyAfterSecond(state: ConversationState, chosen: DialogueOption, rng: () => number): NpcLine {
  const p = state.persona
  switch (chosen.intent) {
    case 'mention':
      if (!p.receptive) return { text: pick(state.rapport < 0 ? COOL_REPLIES[p.personality] : STEP3_LINES.notForMe, rng), gesture: 'talk' }
      return state.rapport >= 2
        ? { text: pick(STEP3_LINES.interested, rng), gesture: 'happy' }
        : { text: pick(STEP3_LINES.hesitant, rng), gesture: 'confused' }
    case 'probe':
      if (tier(state.rapport) === 'cool') return { text: pick(COOL_REPLIES[p.personality], rng), gesture: 'confused' }
      return p.receptive
        ? { text: pick(STEP3_LINES.opening, rng), gesture: 'talk' }
        : { text: pick(STEP3_LINES.closed, rng), gesture: 'talk' }
    case 'hard-sell':
      return p.receptive && p.personality === 'enthusiastic'
        ? { text: pick(STEP3_LINES.enthusedByPitch, rng), gesture: 'happy' }
        : { text: pick(STEP3_LINES.pressured, rng), gesture: 'confused' }
    case 'offer-exit':
      return { text: pick(STEP3_LINES.staying, rng), gesture: 'happy' }
    default: {
      if (tier(state.rapport) === 'warm') {
        const second = INTEREST_LINES[p.interests[1]]
        return { text: pick(p.receptive ? second.revealOpen : second.revealPolite, rng), gesture: 'talk' }
      }
      return tier(state.rapport) === 'neutral'
        ? { text: pick(NEUTRAL_REPLIES[p.personality], rng), gesture: 'nod' }
        : { text: pick(COOL_REPLIES[p.personality], rng), gesture: 'confused' }
    }
  }
}

function finish(
  state: ConversationState,
  outcome: ConversationOutcomeKind,
  insight: keyof typeof INSIGHTS,
  rng: () => number,
  opts: { headsToCafe?: boolean; endedEarly?: boolean; farewell?: keyof typeof FAREWELLS } = {},
): ConversationState {
  const farewellKey = opts.farewell
    ?? (outcome === 'excellent' ? 'excellent'
      : outcome === 'positive' ? (opts.headsToCafe ? 'positiveCafe' : 'positive')
        : outcome === 'poor' ? 'poor'
          : insight === 'respectful' ? 'respectful' : insight === 'declined' ? 'declined' : 'neutral')
  const gesture: NpcGesture = outcome === 'excellent' ? 'happy'
    : outcome === 'poor' ? 'disappointed'
      : insight === 'respectful' ? 'nod' : 'goodbye'
  const goodRead = outcome === 'excellent' || outcome === 'positive' || insight === 'respectful'
  return {
    ...state,
    npc: { text: pick(FAREWELLS[farewellKey], rng), gesture },
    options: [],
    result: {
      outcome,
      multiplier: OUTCOME_MULTIPLIER[outcome],
      headsToCafe: !!opts.headsToCafe,
      goodRead,
      endedEarly: !!opts.endedEarly,
      insight: INSIGHTS[insight],
    },
  }
}

function resolveFinal(state: ConversationState, chosen: DialogueOption, rng: () => number): ConversationState {
  const p = state.persona
  const r = state.rapport
  const primed = state.cafeMentioned || state.opportunity
  switch (chosen.intent) {
    case 'invite':
      if (p.receptive) {
        if (r >= 2 && primed && state.pressure < 2.5) return finish(state, 'excellent', 'excellent', rng, { headsToCafe: true })
        if (r >= 1) return finish(state, 'positive', 'positiveCurious', rng, { headsToCafe: true })
        return finish(state, 'neutral', 'plain', rng)
      }
      if (r >= 2) return finish(state, 'neutral', 'declined', rng)
      return finish(state, 'poor', state.history.includes('early-pitch') || state.history.includes('mention') ? 'pressure' : 'pushy', rng)
    case 'door-open':
      if (p.receptive) {
        if (r >= 1.5) return finish(state, 'positive', r >= 2 ? 'positivePassive' : 'positiveCurious', rng, { headsToCafe: primed })
        return finish(state, 'neutral', 'plain', rng)
      }
      if (r >= 2) return finish(state, 'positive', 'positiveWarm', rng)
      if (r >= 0) return finish(state, 'neutral', state.cafeMentioned ? 'declined' : 'plain', rng)
      return finish(state, 'poor', 'pressure', rng)
    case 'farewell':
      if (p.receptive) return r >= 2 ? finish(state, 'positive', 'positivePassive', rng) : finish(state, 'neutral', 'plain', rng)
      if (r >= 2) return finish(state, 'positive', 'positiveWarm', rng)
      return finish(state, 'neutral', 'respectful', rng)
    case 'push':
      if (p.receptive && p.personality === 'enthusiastic' && r >= 2) return finish(state, 'positive', 'positiveCurious', rng, { headsToCafe: true })
      return finish(state, 'poor', p.receptive ? 'pushy' : 'pressure', rng)
    default:
      if (isHurried(p)) return finish(state, 'poor', 'lingered', rng)
      if (r >= 2.5) return finish(state, 'positive', 'positiveWarm', rng)
      return finish(state, 'neutral', 'plain', rng)
  }
}

export function startConversation(profileId: string, seed = Math.floor(Math.random() * 2 ** 31)): ConversationState {
  const rng = createRng(seed)
  const persona = rollPersona(profileId, rng)
  const lead = INTEREST_LINES[persona.interests[0]]
  const plain = persona.personality === 'reserved' || persona.personality === 'busy' || persona.personality === 'indifferent'
    || persona.personality === 'sceptical' || persona.mood === 'rushed' || persona.mood === 'guarded'
  const opener = persona.personality === 'hostile'
    ? pick(GENERIC.hostileOpeners, rng)
    : pick(plain ? lead.openers.plain : lead.openers.warm, rng)
  return {
    profileId,
    persona,
    seed,
    step: 0,
    rapport: 0,
    pressure: 0,
    cafeMentioned: false,
    opportunity: false,
    history: [],
    npc: { text: opener, gesture: persona.personality === 'hostile' ? 'listen' : 'talk' },
    options: firstOptions(persona, rng),
    result: null,
  }
}

export function chooseOption(state: ConversationState, optionId: string): ConversationState {
  if (state.result) return state
  const chosen = state.options.find(o => o.id === optionId)
  if (!chosen) return state
  const rng = createRng(state.seed + (state.step + 1) * 7919)
  const effect = effectOf(chosen, state)
  let next: ConversationState = {
    ...state,
    rapport: state.rapport + effect.rapport,
    pressure: state.pressure + effect.pressure,
    history: [...state.history, chosen.intent],
    cafeMentioned: state.cafeMentioned || chosen.intent === 'early-pitch' || chosen.intent === 'mention' || chosen.intent === 'hard-sell',
  }

  // Graciously stepping back from someone who wants to be on their way ends things well
  if ((chosen.intent === 'excuse' || chosen.intent === 'offer-exit') && wantsOut(next.persona, state.rapport)) {
    return finish({ ...next, step: next.step + 1 }, 'neutral', 'respectful', rng, { endedEarly: true })
  }

  if (state.step < DECISIONS - 1 && walksOff(next)) {
    return finish({ ...next, step: next.step + 1 }, 'poor', next.persona.receptive ? 'pushy' : 'pressure', rng, { endedEarly: true, farewell: 'walkedOff' })
  }

  if (state.step === 0) {
    next = { ...next, step: 1, npc: replyAfterFirst(next, chosen, rng) }
    return { ...next, options: secondOptions(next, rng) }
  }
  if (state.step === 1) {
    const opportunity = chosen.intent === 'probe' && next.persona.receptive && tier(next.rapport) !== 'cool'
    next = { ...next, step: 2, opportunity: next.opportunity || opportunity, npc: replyAfterSecond(next, chosen, rng) }
    return { ...next, options: thirdOptions(next, rng) }
  }
  return resolveFinal({ ...next, step: DECISIONS }, chosen, rng)
}
