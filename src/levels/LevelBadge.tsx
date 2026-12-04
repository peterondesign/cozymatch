import { useEffect, useRef, useState } from 'react'
import { playSfx } from '../sfx'
import { LEVELS, PARK_DIALOGUES, getLevel } from './levelCatalog'
import { useProgressionStore } from './progressionStore'
import './levels.css'

const TIER_LABEL = {
  easy: 'Easy',
  moderate: 'Moderate',
  hard: 'Hard',
  impossible: 'Impossible',
} as const

export function LevelBadge() {
  const currentLevel = useProgressionStore((s) => s.currentLevel)
  const completedLevels = useProgressionStore((s) => s.completedLevels)
  const progress = useProgressionStore((s) => s.progress)
  const justCompleted = useProgressionStore((s) => s.justCompleted)
  const dismissCompleted = useProgressionStore((s) => s.dismissCompleted)
  const selectLevel = useProgressionStore((s) => s.selectLevel)
  const [open, setOpen] = useState(false)
  const [showGrid, setShowGrid] = useState(false)

  const level = getLevel(currentLevel)
  const doneCount = level.objectives.filter((o) => (progress[o.kind] ?? 0) >= o.target).length
  const maxUnlocked = Math.min(LEVELS.length, (completedLevels[completedLevels.length - 1] ?? 0) + 1)

  useEffect(() => {
    if (!justCompleted) return
    playSfx('checkout')
    const id = window.setTimeout(dismissCompleted, 4500)
    return () => window.clearTimeout(id)
  }, [justCompleted, dismissCompleted])

  return (
    <>
      <div className="lvl-hud">
        <button
          type="button"
          className="lvl-pill"
          aria-expanded={open}
          onClick={() => {
            playSfx('uiClick')
            setOpen((v) => !v)
          }}
        >
          <span>★</span> Level {level.id} <small>{doneCount}/{level.objectives.length}</small>
        </button>

        {open && (
          <div className="lvl-popover" role="dialog" aria-label={`Level ${level.id} objectives`}>
            <div className="lvl-pop-head">
              <div>
                <strong>Level {level.id} · {level.title}</strong>
                <span className={`lvl-tier lvl-tier-${level.difficulty}`}>{TIER_LABEL[level.difficulty]}</span>
              </div>
              <button type="button" className="lvl-link" onClick={() => setShowGrid((g) => !g)}>
                {showGrid ? 'Objectives' : 'All 20'}
              </button>
            </div>
            <p className="lvl-story">{level.storyBeat}</p>

            {!showGrid ? (
              <>
                <ul className="lvl-obj-list">
                  {level.objectives.map((obj) => {
                    const cur = Math.min(obj.target, progress[obj.kind] ?? 0)
                    const ok = cur >= obj.target
                    return (
                      <li key={obj.id} className={ok ? 'done' : ''}>
                        <span>{ok ? '✓' : '○'} {obj.label}</span>
                        <b>{cur}/{obj.target}</b>
                      </li>
                    )
                  })}
                </ul>
                <div className="lvl-meta">
                  <span>Min quality: <b>{level.minQuality}</b></span>
                  <span>Reward: <b>{level.unlock}</b></span>
                </div>
              </>
            ) : (
              <div className="lvl-grid">
                {LEVELS.map((l) => {
                  const completed = completedLevels.includes(l.id)
                  const current = l.id === currentLevel
                  const locked = l.id > maxUnlocked
                  return (
                    <button
                      key={l.id}
                      type="button"
                      disabled={locked}
                      className={`lvl-cell${completed ? ' completed' : ''}${current ? ' current' : ''}`}
                      onClick={() => {
                        playSfx('uiClick')
                        selectLevel(l.id)
                        setShowGrid(false)
                      }}
                      title={`Level ${l.id}: ${l.title} (${TIER_LABEL[l.difficulty]})`}
                    >
                      {l.id}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {justCompleted !== null && (
        <div className="lvl-complete-toast" role="status" onClick={dismissCompleted}>
          <strong>★ Level {justCompleted} Complete!</strong>
          <span>{getLevel(justCompleted).unlock}</span>
        </div>
      )}
    </>
  )
}

type ChatStep = {
  npcLine: string
  options: { text: string; warmth: number; reaction: string }[]
}

const CHAT_STEPS: ChatStep[] = [
  {
    npcLine: 'Oh, hi there! The blossoms by the bridge look extra lively today, don’t they?',
    options: [
      { text: 'They really do — I love taking a quiet pause here between errands.', warmth: 2, reaction: 'Right? It’s the best spot to catch your breath.' },
      { text: 'Yeah, though the pollen gets everywhere sometimes.', warmth: 0, reaction: 'Haha, fair point! Good thing there’s a breeze.' },
      { text: 'I’ve been watching the river all morning — it’s so calm.', warmth: 1, reaction: 'That shimmer under the bridge is super soothing.' },
    ],
  },
  {
    npcLine: 'I’ve been walking around Sakura Park for an hour trying to clear my head.',
    options: [
      { text: 'Busy week? Sometimes a slow afternoon helps reset everything.', warmth: 2, reaction: 'Exactly what I needed to hear.' },
      { text: 'An hour? You must be getting your steps in!', warmth: 1, reaction: 'Definitely! My feet are starting to feel it.' },
      { text: 'You should probably head home and rest then.', warmth: 0, reaction: 'Maybe… though I’m not quite ready to go indoors yet.' },
    ],
  },
  {
    npcLine: 'Wait — do I smell toasted tea leaves coming from over by the corner?',
    options: [
      { text: 'Good nose! We just sifted a fresh tin of ceremonial matcha.', warmth: 2, reaction: 'No wonder it smells so earthy and sweet!' },
      { text: 'Probably the grocer down the path — they stock lots of herbs.', warmth: 0, reaction: 'Oh, maybe! It smells freshly whisked though.' },
      { text: 'Could be the little wooden kiosk by the sakura trees.', warmth: 1, reaction: 'Oh, I noticed the cute sage awning earlier!' },
    ],
  },
  {
    npcLine: 'Do you usually drink yours hot and traditional, or iced with something sweet?',
    options: [
      { text: 'Depends on the mood — iced with garden berries hits different on sunny days.', warmth: 2, reaction: 'Wait, garden berries?! That sounds amazing.' },
      { text: 'Plain hot matcha only. Anything else hides the leaf.', warmth: 1, reaction: 'Ooh, a purist! I respect that.' },
      { text: 'Honestly I just drink whatever is quickest to make.', warmth: 0, reaction: 'Haha, I feel that on busy mornings.' },
    ],
  },
  {
    npcLine: 'Are those actual strawberry and matcha beds fenced in over by the west lawn?',
    options: [
      { text: 'Yep! We tend them every couple of hours so every cup tastes fresh.', warmth: 2, reaction: 'That’s so cool — real park-to-cup tea!' },
      { text: 'Yeah, though keeping weeds away takes a lot of patience.', warmth: 1, reaction: 'I can imagine, gardening is real work.' },
      { text: 'Just decorative planters mostly.', warmth: 0, reaction: 'Oh really? They looked super lush from here.' },
    ],
  },
  {
    npcLine: 'I’m always nervous trying new cafés because some places rush your drink.',
    options: [
      { text: 'We whisk every bowl to order — you can literally watch us make it at the window.', warmth: 2, reaction: 'Watching the whisking is half the joy!' },
      { text: 'True, quick service is important when there’s a line.', warmth: 0, reaction: 'Yeah, I prefer somewhere unhurried though.' },
      { text: 'If you come at a quieter hour, it’s super peaceful by the counter.', warmth: 1, reaction: 'That sounds right up my alley.' },
    ],
  },
  {
    npcLine: 'Do you happen to have a favorite pairing with a warm bowl of matcha?',
    options: [
      { text: 'A drizzle of local blossom honey — smooths out the finish gently.', warmth: 2, reaction: 'Blossom honey! My mouth is watering now.' },
      { text: 'Just chilled oat milk over ice, super clean.', warmth: 1, reaction: 'Classic combo, can never go wrong with that.' },
      { text: 'I usually skip pairings and keep it simple.', warmth: 0, reaction: 'Simple works too.' },
    ],
  },
  {
    npcLine: 'Well, chatting with you honestly made my afternoon. What do you think I should do next?',
    options: [
      { text: 'Swing by the kiosk window whenever you’re ready — I’ll whisk you something special.', warmth: 2, reaction: 'Deal! I’m heading right over to order.' },
      { text: 'Maybe sit on the bench by the river for a bit longer.', warmth: 1, reaction: 'Good idea — and I’ll stop by your counter right after!' },
      { text: 'Catch you around the park another day!', warmth: 0, reaction: 'See you around! Thanks for the chat.' },
    ],
  },
]

export function ParkDialogueModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const recordParkRecruit = useProgressionStore((s) => s.recordParkRecruit)
  const [stepIdx, setStepIdx] = useState(0)
  const [warmth, setWarmth] = useState(0)
  const [reaction, setReaction] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)
  const [seed, setSeed] = useState(0)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setStepIdx(0)
      setWarmth(0)
      setReaction(null)
      setFinished(false)
      setSeed((s) => s + 1)
    }
  }, [open])

  // Allow clicking anywhere outside the popover or pressing Escape to exit chat smoothly
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const t = window.setTimeout(() => window.addEventListener('pointerdown', onPointerDown), 50)
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null
  const speaker = PARK_DIALOGUES[seed % PARK_DIALOGUES.length].speaker
  const step = CHAT_STEPS[stepIdx]
  // Rotate option order per step & conversation so the best answer is never in a predictable slot
  const shift = (stepIdx + seed) % step.options.length
  const orderedOptions = [...step.options.slice(shift), ...step.options.slice(0, shift)]

  const pick = (opt: ChatStep['options'][number]) => {
    const nextWarmth = warmth + opt.warmth
    setWarmth(nextWarmth)
    setReaction(opt.reaction)
    if (stepIdx >= CHAT_STEPS.length - 1) {
      setFinished(true)
      if (nextWarmth >= 10) {
        playSfx('checkout')
        recordParkRecruit()
      } else {
        playSfx('uiClick')
      }
    } else {
      playSfx('uiClick')
    }
  }

  return (
    <div ref={cardRef} className="lvl-chat-popover" role="dialog" aria-label={`Chat with ${speaker}`}>
      <div className="lvl-chat-head">
        <span className="lvl-modal-eyebrow">{speaker} · {stepIdx + 1}/{CHAT_STEPS.length}</span>
        <button type="button" className="lvl-chat-close" onClick={onClose} aria-label="Close chat">×</button>
      </div>
      <p className="lvl-chat-quote">“{reaction ?? step.npcLine}”</p>
      {finished ? (
        <div className="lvl-modal-result">
          <span className={warmth >= 10 ? 'good' : 'muted'}>
            {warmth >= 10 ? '✓ Guest warmed up & is headed to your Matcha Café!' : 'Friendly chat! Try warmer responses next time to invite them over.'}
          </span>
          <button type="button" className="lvl-done-btn" onClick={onClose}>Done</button>
        </div>
      ) : reaction ? (
        <button type="button" className="lvl-done-btn" onClick={() => { setReaction(null); setStepIdx((i) => i + 1) }}>
          Next →
        </button>
      ) : (
        <div className="lvl-modal-choices">
          {orderedOptions.map((o, i) => (
            <button key={i} type="button" className="lvl-choice-btn" onClick={() => pick(o)}>
              {o.text}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
