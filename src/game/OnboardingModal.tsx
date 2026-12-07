import { useState } from 'react'
import { playSfx } from '../sfx'
import { AVATARS, avatarSrc, generateRecoveryCode, scenePath } from './gameData'
import { useGameStore } from './gameStore'
import { isSupabaseConfigured, restoreSaveFromCloud, syncSaveToCloud } from './supabaseSync'
import { navigateToScene, type CozyScenePath } from '../navigation'

export function OnboardingModal() {
  const completeOnboarding = useGameStore(s => s.completeOnboarding)
  const applyRestoredSnapshot = useGameStore(s => s.applyRestoredSnapshot)
  const markSynced = useGameStore(s => s.markSynced)

  const [step, setStep] = useState<'profile' | 'code' | 'restore'>('profile')
  const [name, setName] = useState('')
  const [avatarId, setAvatarId] = useState('avatar-1')
  const [recoveryCode] = useState(() => generateRecoveryCode())
  const [copied, setCopied] = useState(false)

  // Restore flow state
  const [restoreInput, setRestoreInput] = useState('')
  const [restoreStatus, setRestoreStatus] = useState<{ kind: 'idle' | 'loading' | 'error' | 'ok'; message?: string }>({ kind: 'idle' })

  const handleContinueToCode = (e: React.FormEvent) => {
    e.preventDefault()
    playSfx('menuSelect')
    setStep('code')
  }

  const handleCopyCode = async () => {
    playSfx('copy')
    try {
      await navigator.clipboard.writeText(recoveryCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(true)
    }
  }

  const handleStartBrewing = () => {
    playSfx('levelUp')
    const finalName = name.trim() || 'Little Whisk'
    completeOnboarding(finalName, avatarId, recoveryCode)
    if (isSupabaseConfigured()) {
      const snap = useGameStore.getState().exportSnapshot()
      void syncSaveToCloud(recoveryCode, snap).then(res => {
        if (res.ok) {
          if (res.snapshot) applyRestoredSnapshot(recoveryCode, res.snapshot)
          markSynced()
        }
      })
    }
  }

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault()
    playSfx('menuSelect')
    setRestoreStatus({ kind: 'loading', message: 'Looking up your café…' })
    const result = await restoreSaveFromCloud(restoreInput)
    if (!result.ok) {
      setRestoreStatus({ kind: 'error', message: result.error })
      return
    }
    const { row, normalizedCode } = result
    applyRestoredSnapshot(normalizedCode, row.game_state ?? {}, {
      displayName: row.display_name,
      avatarId: row.avatar_id,
      currentLevel: row.current_level,
      currentScene: row.current_scene,
      goldBalance: row.gold_balance,
    })
    playSfx('levelUp')
    setRestoreStatus({ kind: 'ok', message: `Welcome back, ${row.display_name}!` })
    const targetPath = scenePath(row.current_scene)
    if (window.location.pathname.toLowerCase() !== targetPath) {
      window.setTimeout(() => navigateToScene(targetPath as CozyScenePath), 650)
    }
  }

  return (
    <div className="cozy-modal-backdrop cozy-onboarding-backdrop" role="dialog" aria-modal="true" aria-label="Welcome to Cozy Matcha Café">
      <div className="cozy-modal-card cozy-onboarding-card">
        {step === 'profile' && (
          <form onSubmit={handleContinueToCode} className="cozy-onboard-form">
            <div className="cozy-onboard-hero">
              <div className="cozy-avatar-ring">
                <img src={avatarSrc(avatarId)} alt="Selected avatar" />
              </div>
              <span className="cozy-pill-tag">🍵 Cozy Matcha Café</span>
              <h1>Welcome, little whisk!</h1>
              <p>Your matcha journey is about to begin.</p>
            </div>

            <label className="cozy-field">
              <span>Your name</span>
              <input
                type="text"
                maxLength={32}
                placeholder="Enter your name"
                value={name}
                onChange={e => setName(e.target.value)}
                autoFocus
              />
            </label>

            <div className="cozy-field">
              <span>Choose your barista avatar</span>
              <div className="cozy-avatar-grid" role="radiogroup" aria-label="Choose your avatar">
                {AVATARS.map(av => (
                  <button
                    key={av.id}
                    type="button"
                    role="radio"
                    aria-checked={avatarId === av.id}
                    className={`cozy-avatar-choice${avatarId === av.id ? ' is-selected' : ''}`}
                    onMouseEnter={() => playSfx('menuHover')}
                    onClick={() => {
                      playSfx('menuSelect')
                      setAvatarId(av.id)
                    }}
                  >
                    <img src={av.src} alt={av.label} loading="lazy" />
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="cozy-btn-primary"
              onMouseEnter={() => playSfx('menuHover')}
            >
              Continue →
            </button>

            <button
              type="button"
              className="cozy-link-btn"
              onMouseEnter={() => playSfx('menuHover')}
              onClick={() => {
                playSfx('menuSelect')
                setStep('restore')
              }}
            >
              Already have a café? Restore your progress
            </button>
          </form>
        )}

        {step === 'code' && (
          <div className="cozy-onboard-form">
            <div className="cozy-onboard-hero">
              <div className="cozy-avatar-ring">
                <img src={avatarSrc(avatarId)} alt="Selected avatar" />
              </div>
              <span className="cozy-pill-tag">🔑 Keep this safe</span>
              <h1>Your café recovery code</h1>
              <p>
                Save this secret matcha code. You can enter it on any other device to restore your café, inventory, garden, and upgrades — no password required.
              </p>
            </div>

            <div className="cozy-code-box">
              <code>{recoveryCode}</code>
              <button
                type="button"
                className="cozy-btn-secondary"
                onMouseEnter={() => playSfx('menuHover')}
                onClick={handleCopyCode}
              >
                {copied ? '✓ Copied' : 'Copy'}
              </button>
            </div>

            <button
              type="button"
              className="cozy-btn-primary"
              onMouseEnter={() => playSfx('menuHover')}
              onClick={handleStartBrewing}
            >
              Let’s get brewing 🍵
            </button>

            <button
              type="button"
              className="cozy-link-btn"
              onMouseEnter={() => playSfx('menuHover')}
              onClick={() => {
                playSfx('menuBack')
                setStep('profile')
              }}
            >
              ← Edit name or avatar
            </button>
          </div>
        )}

        {step === 'restore' && (
          <form onSubmit={handleRestore} className="cozy-onboard-form">
            <div className="cozy-onboard-hero">
              <span className="cozy-pill-tag">☁️ Cross-device sync</span>
              <h1>Restore your café</h1>
              <p>Enter the recovery code from your other device to bring back your café and progress.</p>
            </div>

            <label className="cozy-field">
              <span>Recovery code</span>
              <input
                type="text"
                placeholder="MATCHA-MOCHI-8K4P-Q7R2"
                value={restoreInput}
                onChange={e => setRestoreInput(e.target.value)}
                autoFocus
                required
              />
            </label>

            {restoreStatus.message && (
              <div className={`cozy-inline-alert is-${restoreStatus.kind}`}>
                {restoreStatus.message}
              </div>
            )}

            <button
              type="submit"
              className="cozy-btn-primary"
              disabled={restoreStatus.kind === 'loading'}
              onMouseEnter={() => playSfx('menuHover')}
            >
              {restoreStatus.kind === 'loading' ? 'Restoring…' : 'Restore progress'}
            </button>

            <button
              type="button"
              className="cozy-link-btn"
              onMouseEnter={() => playSfx('menuHover')}
              onClick={() => {
                playSfx('menuBack')
                setStep('profile')
              }}
            >
              ← Start a new café instead
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
