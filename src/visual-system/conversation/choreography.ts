import type { ConversationBeat, ConversationPhase } from '../../game/conversation/conversationStore'
import { lineDuration } from '../../game/conversation/conversationStore'
import type { NpcGesture } from '../../game/conversation/engine'
import type { ConversationOutcomeKind } from '../../game/goldBoost'
import type { AnimationState } from '../characters/character-animations'

/**
 * Which body language plays when. A reaction (a nod, a puzzled tilt) leads, then the speaker talks
 * through the rest of the line while the other listens; the farewell resolves into a little wave.
 */

export interface ChoreographyInput {
  phase: ConversationPhase
  beat: ConversationBeat
  /** Seconds since the phase or beat last changed */
  age: number
  npcLine: { text: string; gesture: NpcGesture } | null
  playerLine: string | null
  outcome: ConversationOutcomeKind | null
  cancelled: boolean
}

const GESTURE_ANIMATION: Record<NpcGesture, AnimationState> = {
  talk: 'talk',
  listen: 'listen',
  nod: 'nod',
  happy: 'happy',
  confused: 'confused',
  disappointed: 'disappointed',
  goodbye: 'goodbye',
}

export function npcAnimationFor({ phase, beat, age, npcLine, outcome }: ChoreographyInput): AnimationState {
  if (phase === 'greeting') return 'wave'
  if (phase === 'outcome') {
    if (outcome === 'poor') return 'disappointed'
    return age < 1.6 && npcLine ? GESTURE_ANIMATION[npcLine.gesture] : 'goodbye'
  }
  if (phase !== 'talking') return 'idle'
  if (beat === 'player') return age < 0.5 ? 'idle' : 'listen'
  if (beat === 'choosing' || !npcLine) return 'listen'
  const reaction = npcLine.gesture !== 'talk' && npcLine.gesture !== 'listen'
  if (reaction && age < 1.4) return GESTURE_ANIMATION[npcLine.gesture]
  return age < lineDuration(npcLine.text) ? 'talk' : 'listen'
}

export function playerAnimationFor({ phase, beat, age, playerLine, outcome, cancelled }: ChoreographyInput): AnimationState {
  if (phase === 'greeting') return age < 1.8 ? 'wave' : 'idle'
  if (phase === 'approaching') return 'idle'
  if (phase === 'outcome') {
    if (age < 1.6) return outcome === 'excellent' ? 'happy' : outcome === 'poor' ? 'disappointed' : 'nod'
    return outcome === 'poor' ? 'idle' : 'goodbye'
  }
  if (phase === 'parting') return cancelled && age < 1.2 ? 'goodbye' : 'idle'
  if (phase !== 'talking') return 'idle'
  if (beat === 'player') return playerLine && age < lineDuration(playerLine) ? 'talk' : 'idle'
  if (beat === 'npc') return 'listen'
  return 'idle'
}
