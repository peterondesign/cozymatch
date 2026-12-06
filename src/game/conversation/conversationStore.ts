import { create } from 'zustand'
import { exposeDev } from '../devHooks'
import { useGameStore } from '../gameStore'
import { chooseOption, startConversation, type ConversationState } from './engine'

/**
 * The one conversation that can be running in the park. The 3D scene moves the characters and the
 * camera through the phases; the HUD shows the speech and choices; this store keeps them in step.
 */
export type ConversationPhase =
  | 'idle'
  /** The visitor noticed the wave and waves back */
  | 'greeting'
  /** The visitor walks over to a conversational distance */
  | 'approaching'
  | 'talking'
  /** The result lands and the gold multiplier is awarded */
  | 'outcome'
  /** The camera returns and the visitor heads off */
  | 'parting'

/** Who has the floor while talking */
export type ConversationBeat = 'npc' | 'player' | 'choosing'

interface ConversationStore {
  phase: ConversationPhase
  beat: ConversationBeat
  agentId: number | null
  profileId: string | null
  name: string
  dialogue: ConversationState | null
  /** The visitor's reply, held back while the player's own line is on screen */
  pending: ConversationState | null
  playerLine: string | null
  cancelled: boolean
  begin: (agentId: number, profileId: string, name: string, seed?: number) => boolean
  approach: () => void
  arrive: () => void
  choose: (optionId: string) => void
  revealReply: () => void
  readyForChoice: () => void
  conclude: () => void
  part: () => void
  cancel: () => void
  end: () => void
}

const IDLE = {
  phase: 'idle' as ConversationPhase,
  beat: 'npc' as ConversationBeat,
  agentId: null,
  profileId: null,
  name: '',
  dialogue: null,
  pending: null,
  playerLine: null,
  cancelled: false,
}

export const useConversationStore = create<ConversationStore>((set, get) => ({
  ...IDLE,

  begin: (agentId, profileId, name, seed) => {
    if (get().phase !== 'idle') return false
    set({ ...IDLE, phase: 'greeting', agentId, profileId, name, dialogue: startConversation(profileId, seed) })
    return true
  },

  approach: () => {
    if (get().phase === 'greeting') set({ phase: 'approaching' })
  },

  arrive: () => {
    if (get().phase === 'approaching') set({ phase: 'talking', beat: 'npc' })
  },

  choose: optionId => {
    const { phase, beat, dialogue } = get()
    if (phase !== 'talking' || beat !== 'choosing' || !dialogue) return
    const option = dialogue.options.find(o => o.id === optionId)
    if (!option) return
    set({ beat: 'player', playerLine: option.text, pending: chooseOption(dialogue, optionId) })
  },

  revealReply: () => {
    const { beat, pending } = get()
    if (beat !== 'player' || !pending) return
    set({ beat: 'npc', dialogue: pending, pending: null, playerLine: null })
  },

  readyForChoice: () => {
    const { phase, beat, dialogue } = get()
    if (phase === 'talking' && beat === 'npc' && dialogue && !dialogue.result) set({ beat: 'choosing' })
  },

  conclude: () => {
    const { phase, dialogue, profileId } = get()
    if (phase !== 'talking' || !dialogue?.result || !profileId) return
    useGameStore.getState().applyConversationOutcome(dialogue.result, profileId)
    set({ phase: 'outcome' })
  },

  part: () => {
    const phase = get().phase
    if (phase === 'outcome' || phase === 'talking' || phase === 'greeting' || phase === 'approaching') set({ phase: 'parting' })
  },

  // Walking away mid-conversation: no reward, no penalty
  cancel: () => {
    const phase = get().phase
    if (phase === 'idle' || phase === 'parting' || phase === 'outcome') return
    set({ phase: 'parting', cancelled: true, playerLine: null, pending: null })
  },

  end: () => set({ ...IDLE }),
}))

exposeDev('__cozyConversation', { store: useConversationStore, chooseOption })

export const isConversationActive = () => useConversationStore.getState().phase !== 'idle'

/** Seconds a line stays on screen: long enough to type out and be read */
export function lineDuration(text: string): number {
  return Math.min(4.2, 0.9 + text.length / 38 + text.split(' ').length * 0.05)
}
