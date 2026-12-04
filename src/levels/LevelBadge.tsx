import { useEffect, useState } from 'react'
import { playSfx } from '../sfx'
import { LEVELS, PARK_DIALOGUES, getLevel, type DialogueChoice } from './levelCatalog'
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

export function ParkDialogueModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const recordParkRecruit = useProgressionStore((s) => s.recordParkRecruit)
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<DialogueChoice | null>(null)

  useEffect(() => {
    if (open) {
      setIndex((i) => (i + 1) % PARK_DIALOGUES.length)
      setPicked(null)
    }
  }, [open])

  if (!open) return null
  const dialogue = PARK_DIALOGUES[index]

  const choose = (choice: DialogueChoice) => {
    setPicked(choice)
    if (choice.recruited) {
      playSfx('checkout')
      recordParkRecruit()
    } else {
      playSfx('removeFromCart')
    }
  }

  return (
    <div className="lvl-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Chat with ${dialogue.speaker}`}>
      <div className="lvl-modal-card">
        <div className="lvl-modal-eyebrow">Sakura Park · {dialogue.speaker}</div>
        <p className="lvl-modal-quote">“{picked ? picked.reply : dialogue.prompt}”</p>
        {!picked ? (
          <div className="lvl-modal-choices">
            {dialogue.choices.map((c) => (
              <button key={c.tone} type="button" className="lvl-choice-btn" onClick={() => choose(c)}>
                {c.text}
              </button>
            ))}
          </div>
        ) : (
          <div className="lvl-modal-result">
            <span className={picked.recruited ? 'good' : 'muted'}>
              {picked.recruited ? '✓ Guest headed to your Matcha Café!' : 'Maybe next time — try a warm, balanced invite.'}
            </span>
            <button type="button" className="lvl-done-btn" onClick={onClose}>
              Continue
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
