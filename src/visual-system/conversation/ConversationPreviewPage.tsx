import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { ConversationOutcomeKind } from '../../game/goldBoost'
import { OUTCOME_MULTIPLIER } from '../../game/goldBoost'
import type { AnimationState } from '../characters/character-animations'
import { CharacterLookContext } from '../characters/character-look'
import { CHARACTER_PROFILES, GUEST_PROFILES } from '../characters/character-profiles'
import { UiButton } from '../ui/Button'
import '../ui/styles.css'
import { createInteractionActor, InteractingCharacter, type InteractionActor } from './CharacterInteractionAnimation'
import { ConversationCamera, type ConversationFocus } from './ConversationCamera'
import { ConversationOutcome } from './ConversationOutcome'
import { DialogueOptions } from './DialogueOptions'
import { DialogueProgress } from './DialogueProgress'
import { GoldMultiplierHUD } from './GoldMultiplierHUD'
import { NPCSpeechBubble } from './NPCSpeechBubble'
import { WaveInteraction } from './WaveInteraction'
import './conversation.css'

const OWNER = CHARACTER_PROFILES.find(profile => profile.id === 'matcha-owner')!
const GESTURES: AnimationState[] = ['idle', 'wave', 'walk', 'listen', 'talk', 'nod', 'happy', 'confused', 'disappointed', 'goodbye']
const OUTCOMES: { kind: ConversationOutcomeKind; insight: string }[] = [
  { kind: 'excellent', insight: 'Common ground first, then the café came up naturally.' },
  { kind: 'positive', insight: 'They were keen. A clear invitation could have brought them straight over.' },
  { kind: 'neutral', insight: "They weren't up for a chat. Giving them space was the right call." },
  { kind: 'poor', insight: 'Too much, too soon. They needed more rapport before the pitch.' },
]
const SAMPLE_OPTIONS = [
  { id: 'a', text: 'How long have you been doing yoga?' },
  { id: 'b', text: 'I gave up coffee last year. The first week was rough.' },
  { id: 'c', text: 'Have you tried the matcha cart yet? It’s mine, just over there.' },
]

/** Two characters facing each other at conversational distance, posed by the gesture pickers */
function ConversationStage({ npcIndex, npcGesture, playerGesture, framed, line }: {
  npcIndex: number
  npcGesture: AnimationState
  playerGesture: AnimationState
  framed: boolean
  line: string
}) {
  const player = useRef<InteractionActor>(createInteractionActor(-0.68, 0, 0.2, Math.PI / 2))
  const npc = useRef<InteractionActor>(createInteractionActor(0.68, 0, -0.2, -Math.PI / 2))
  player.current.animationState = playerGesture
  npc.current.animationState = npcGesture
  const focusRef = useRef<ConversationFocus | null>({ player: new THREE.Vector3(-0.68, 0, 0.2), npc: new THREE.Vector3(0.68, 0, -0.2) })
  // drei's Html loses its content if it mounts during the canvas's first render, so it joins a moment later
  const [bubble, setBubble] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setBubble(true), 300)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <>
      <OrbitControls makeDefault target={[0, 0.9, 0]} minDistance={3} maxDistance={14} />
      <ConversationCamera active={framed} focusRef={focusRef} />
      <InteractingCharacter actorRef={player} profile={OWNER} scale={0.96} />
      <InteractingCharacter actorRef={npc} profile={GUEST_PROFILES[npcIndex]} scale={0.92}>
        {bubble && (
          <Html position={[0, 1.8, 0]} style={{ pointerEvents: 'none' }}>
            <div className="vs-speech-anchor">
              <NPCSpeechBubble key={line} name={GUEST_PROFILES[npcIndex].name} text={line} />
            </div>
          </Html>
        )}
      </InteractingCharacter>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[4.5, 64]} />
        <meshStandardMaterial color="#b9d48a" roughness={0.95} />
      </mesh>
      <ContactShadows position={[0, 0.01, 0]} opacity={0.35} scale={8} blur={2.4} far={3} />
    </>
  )
}

/**
 * Visual-system playground for park conversations: every piece the game uses (gestures, the
 * conversation camera, speech bubbles, replies, progress, outcome stamp, multiplier chip and the
 * contextual wave) rendered on its own.
 */
export function ConversationPreviewPage() {
  const [npcIndex, setNpcIndex] = useState(3)
  const [npcGesture, setNpcGesture] = useState<AnimationState>('talk')
  const [playerGesture, setPlayerGesture] = useState<AnimationState>('listen')
  const [framed, setFramed] = useState(false)
  const [step, setStep] = useState(1)
  const [outcome, setOutcome] = useState<{ kind: ConversationOutcomeKind; insight: string; key: number } | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const now = useMemo(() => Date.now(), [])
  const line = 'Hi! Just finished yoga by the willow. I feel brand new.'

  return (
    <main className="vs-convo-preview">
      <header>
        <h1>Conversations</h1>
        <p>Park social encounters: the shared components the playable park uses.</p>
      </header>

      <section className="vs-convo-preview-stage">
        <Canvas shadows dpr={[1, 2]} camera={{ fov: 30, position: [0, 3.2, 8], near: 0.1, far: 80 }}>
          <color attach="background" args={['#eef1e2']} />
          <Environment resolution={128} frames={1}>
            <Lightformer form="rect" intensity={1.6} color="#fff4e0" position={[0, 8, 5]} target={[0, 1, 0]} scale={[12, 8, 1]} />
          </Environment>
          <hemisphereLight args={['#fff6e4', '#7f9a5c', 0.8]} />
          <directionalLight castShadow position={[4, 8, 6]} intensity={1.8} color="#ffe9cc" />
          <CharacterLookContext.Provider value="colour">
            <ConversationStage npcIndex={npcIndex} npcGesture={npcGesture} playerGesture={playerGesture} framed={framed} line={line} />
          </CharacterLookContext.Provider>
        </Canvas>
        <div className="vs-convo-preview-hud">
          <DialogueProgress current={step} />
        </div>
        {outcome && (
          <div className="vs-convo-preview-outcome">
            <ConversationOutcome
              key={outcome.key}
              outcome={outcome.kind}
              multiplier={OUTCOME_MULTIPLIER[outcome.kind]}
              insight={outcome.insight}
              onDone={() => setOutcome(null)}
            />
          </div>
        )}
      </section>

      <section className="vs-convo-preview-panel">
        <h2>Gestures</h2>
        <div className="vs-convo-preview-row">
          <label>
            Visitor
            <select value={npcIndex} onChange={e => setNpcIndex(Number(e.target.value))}>
              {GUEST_PROFILES.map((profile, i) => <option key={profile.id} value={i}>{profile.name}</option>)}
            </select>
          </label>
          <label>
            Visitor gesture
            <select value={npcGesture} onChange={e => setNpcGesture(e.target.value as AnimationState)}>
              {GESTURES.map(g => <option key={g}>{g}</option>)}
            </select>
          </label>
          <label>
            Player gesture
            <select value={playerGesture} onChange={e => setPlayerGesture(e.target.value as AnimationState)}>
              {GESTURES.map(g => <option key={g}>{g}</option>)}
            </select>
          </label>
          <UiButton variant="secondary" onClick={() => setFramed(v => !v)}>
            {framed ? 'Restore camera' : 'Conversation camera'}
          </UiButton>
        </div>

        <h2>Speech</h2>
        <div className="vs-convo-preview-row is-bubbles">
          <NPCSpeechBubble name="Ellie" text="Herbal teas, mostly. They're just not the same, though." typing={false} />
          <NPCSpeechBubble name="You" speaker="player" text="Matcha helped me quit coffee. Calmer energy." typing={false} />
        </div>

        <h2>Replies and progress</h2>
        <div className="vs-convo-preview-row">
          {[1, 2, 3].map(n => (
            <UiButton key={n} variant="tertiary" aria-pressed={step === n} onClick={() => setStep(n)}>{n} of 3</UiButton>
          ))}
        </div>
        <DialogueOptions options={SAMPLE_OPTIONS} onSelect={setPicked} />
        {picked && <p className="vs-convo-preview-note">Picked: {SAMPLE_OPTIONS.find(o => o.id === picked)?.text}</p>}

        <h2>Outcome</h2>
        <div className="vs-convo-preview-row">
          {OUTCOMES.map(o => (
            <UiButton key={o.kind} variant="tertiary" onClick={() => setOutcome({ ...o, key: Date.now() })}>
              {o.kind} · {OUTCOME_MULTIPLIER[o.kind]}×
            </UiButton>
          ))}
        </div>

        <h2>Gold multiplier</h2>
        <div className="vs-convo-preview-row">
          <GoldMultiplierHUD multiplier={2} startedAt={now - 1000} expiresAt={now + 59_000} now={now} />
          <GoldMultiplierHUD multiplier={1.5} startedAt={now - 18_000} expiresAt={now + 42_000} now={now} />
          <GoldMultiplierHUD multiplier={0.5} startedAt={now - 33_000} expiresAt={now + 27_000} now={now} />
          <LiveBoost />
        </div>

        <h2>Wave</h2>
        <div className="vs-convo-preview-row">
          <WaveInteraction targetName={GUEST_PROFILES[npcIndex].name} onWave={() => setNpcGesture('wave')} />
        </div>
      </section>
    </main>
  )
}

/** A real-time chip that restarts itself, to watch the countdown drain */
function LiveBoost() {
  const [start, setStart] = useState(() => Date.now())
  return <GoldMultiplierHUD multiplier={2} startedAt={start} expiresAt={start + 15_000} onExpire={() => setStart(Date.now())} />
}
