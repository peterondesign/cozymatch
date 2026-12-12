import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { useConversationStore } from '../../game/conversation/conversationStore'
import { GUEST_PROFILES } from '../characters/character-profiles'
import { InteractingCharacter, type InteractionActor } from '../conversation/CharacterInteractionAnimation'
import { npcAnimationFor, type ChoreographyInput } from '../conversation/choreography'
import type { ConversationFocus } from '../conversation/ConversationCamera'
import { clampedBubblePosition, NPCSpeechBubble } from '../conversation/NPCSpeechBubble'

// The bubble hangs from its tail, so its anchor must stay low enough to clear the HUD above
const VISITOR_BUBBLE_BOUNDS = clampedBubblePosition({ top: 180, side: 170, bottom: 220 })
import { ParkVisitorSim, type VisitorEngagement } from './park-visitors'

export interface ParkVisitorsApi {
  waveTarget: () => { id: number; profileIndex: number } | null
  engage: (id: number) => boolean
  sim: ParkVisitorSim
}

export interface WaveTargetInfo {
  id: number
  name: string
}

/** Tracks how long the current phase / beat / line has been running, for the choreography */
export function useChoreographyClock() {
  const ref = useRef({ key: '', at: 0 })
  return (key: string, now: number) => {
    if (ref.current.key !== key) ref.current = { key, at: now }
    return now - ref.current.at
  }
}

export function choreographyInput(age: number): ChoreographyInput {
  const c = useConversationStore.getState()
  return {
    phase: c.phase,
    beat: c.beat,
    age,
    npcLine: c.dialogue?.npc ?? null,
    playerLine: c.playerLine,
    outcome: c.dialogue?.result?.outcome ?? null,
    cancelled: c.cancelled,
  }
}

export function choreographyKey() {
  const c = useConversationStore.getState()
  return `${c.phase}:${c.beat}:${c.dialogue?.npc.text ?? ''}:${c.playerLine ?? ''}`
}

/** The visitor's line, held above their head while they speak and while the player decides */
function VisitorBubble() {
  const phase = useConversationStore(s => s.phase)
  const beat = useConversationStore(s => s.beat)
  const name = useConversationStore(s => s.name)
  const line = useConversationStore(s => s.dialogue?.npc.text)
  const show = !!line && ((phase === 'talking' && beat !== 'player') || phase === 'outcome')
  if (!show) return null
  return (
    <Html position={[0, 1.8, 0]} zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }} calculatePosition={VISITOR_BUBBLE_BOUNDS}>
      <div className="vs-speech-anchor">
        <NPCSpeechBubble key={line} name={name} text={line} />
      </div>
    </Html>
  )
}

/** At most two park visitors on purposeful walks, any of whom can be waved over for a chat. */
export function ParkVisitors({
  playerRef,
  apiRef,
  focusRef,
  onWaveTargetChange,
}: {
  playerRef: RefObject<{ x: number; y: number; z: number }>
  apiRef: RefObject<ParkVisitorsApi | null>
  focusRef: RefObject<ConversationFocus | null>
  onWaveTargetChange?: (target: WaveTargetInfo | null) => void
}) {
  const sim = useMemo(() => new ParkVisitorSim(GUEST_PROFILES.length), [])
  const [roster, setRoster] = useState(() => sim.visitors.map(v => ({ id: v.id, profileIndex: v.profileIndex })))
  const actorRefs = useRef(new Map<number, { current: InteractionActor }>())
  const lastTarget = useRef<number | null>(null)
  const nextTargetCheck = useRef(0)
  const released = useRef<number | null>(null)
  const engagedId = useConversationStore(s => s.agentId)
  const clock = useChoreographyClock()
  const focus = useMemo(() => ({ player: new THREE.Vector3(), npc: new THREE.Vector3() }), [])

  apiRef.current = {
    waveTarget: () => {
      const player = playerRef.current
      const v = player ? sim.waveTarget(player) : null
      return v ? { id: v.id, profileIndex: v.profileIndex } : null
    },
    engage: id => sim.engage(id),
    sim,
  }

  const actorRef = (id: number) => {
    let ref = actorRefs.current.get(id)
    const visitor = sim.visitors.find(v => v.id === id)
    if (!ref && visitor) {
      ref = { current: visitor.actor }
      actorRefs.current.set(id, ref)
    }
    return ref ?? { current: null }
  }

  useFrame(({ clock: frameClock }, dt) => {
    const player = playerRef.current
    if (!player) return
    const conv = useConversationStore.getState()
    const age = clock(choreographyKey(), frameClock.elapsedTime)

    let engagement: VisitorEngagement | null = null
    if (conv.agentId !== null && (conv.phase === 'greeting' || conv.phase === 'approaching' || conv.phase === 'talking' || conv.phase === 'outcome')) {
      engagement = { agentId: conv.agentId, phase: conv.phase, npcAnimation: npcAnimationFor(choreographyInput(age)) }
    }
    if (conv.phase === 'parting' && conv.agentId !== null && released.current !== conv.agentId) {
      released.current = conv.agentId
      sim.release(conv.agentId, !conv.cancelled && !!conv.dialogue?.result?.headsToCafe)
    }

    for (const event of sim.step(dt, player, engagement)) {
      if (event.type === 'waved-back') conv.approach()
      else conv.arrive()
    }

    const engaged = engagement ? sim.visitors.find(v => v.id === engagement.agentId) : null
    for (const visitor of sim.visitors) {
      if (visitor.id % 2 === 0 && visitor !== engaged && visitor.actor.animationState === 'walk') {
        visitor.actor.animationState = 'cycle'
      }
    }
    if (engaged) {
      focus.player.set(player.x, player.y, player.z)
      focus.npc.set(engaged.actor.x, engaged.actor.y, engaged.actor.z)
      focusRef.current = focus
    } else if (conv.phase !== 'parting') {
      focusRef.current = null
    }

    const ids = sim.visitors.map(v => v.id).join(',')
    if (ids !== roster.map(r => r.id).join(',')) {
      for (const id of actorRefs.current.keys()) if (!sim.visitors.some(v => v.id === id)) actorRefs.current.delete(id)
      setRoster(sim.visitors.map(v => ({ id: v.id, profileIndex: v.profileIndex })))
    }

    // Who is close enough to wave to: a few checks a second is plenty for a button
    if (frameClock.elapsedTime < nextTargetCheck.current) return
    nextTargetCheck.current = frameClock.elapsedTime + 0.2
    const target = conv.phase === 'idle' ? sim.waveTarget(player) : null
    if ((target?.id ?? null) !== lastTarget.current) {
      lastTarget.current = target?.id ?? null
      onWaveTargetChange?.(target ? { id: target.id, name: GUEST_PROFILES[target.profileIndex].name } : null)
    }
  })

  return (
    <>
      {roster.map(visitor => (
        <InteractingCharacter key={visitor.id} actorRef={actorRef(visitor.id)} profile={GUEST_PROFILES[visitor.profileIndex]} scale={0.92}>
          {visitor.id === engagedId && <VisitorBubble />}
        </InteractingCharacter>
      ))}
    </>
  )
}
