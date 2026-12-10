import { useRef, useState } from 'react'
import { playSfx } from '../sfx'
import { AVATARS, avatarSrc, scenePath } from './gameData'
import { useGameStore } from './gameStore'
import { isSupabaseConfigured, restoreSaveFromCloud, savePlayerEmail, syncSaveToCloud } from './supabaseSync'
import { navigateToScene, type CozyScenePath } from '../navigation'
import { useToastStore } from './toastStore'

export function OnboardingModal() {
  const completeOnboarding = useGameStore(s => s.completeOnboarding)
  const applyRestoredSnapshot = useGameStore(s => s.applyRestoredSnapshot)
  const markSynced = useGameStore(s => s.markSynced)

  const [step, setStep] = useState<'profile' | 'restore'>('profile')
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [shakeName, setShakeName] = useState(false)
  const [avatarId, setAvatarId] = useState('avatar-1')
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const hasName = name.trim().length > 0

  // Restore flow state
  const [restoreInput, setRestoreInput] = useState('')
  const [restoreStatus, setRestoreStatus] = useState<{ kind: 'idle' | 'loading' | 'error' | 'ok'; message?: string }>({ kind: 'idle' })

  const handleStartBrewing = (e: React.FormEvent) => {
    e.preventDefault()
    const finalName = name.trim()
    if (!finalName) {
      playSfx('menuBack')
      setNameError('Enter your barista name above to unlock Continue.')
      setShakeName(false)
      window.requestAnimationFrame(() => setShakeName(true))
      nameInputRef.current?.focus()
      useToastStore.getState().push({
        title: 'Name required to continue',
        detail: 'Type your barista name in the field above, then tap Continue.',
        tone: 'warning',
      })
      return
    }
    setNameError(null)
    playSfx('menuSelect')
    const recoveryCode = useGameStore.getState().recoveryCode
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
          <form onSubmit={handleStartBrewing} noValidate className="cozy-onboard-form">
            <div className="cozy-onboard-hero">
              <div className="cozy-avatar-ring">
                <img src={avatarSrc(avatarId)} alt="Selected avatar" />
              </div>
              <span className="cozy-pill-tag">🍵 Cozy Matcha Café</span>
              <h1>Welcome, little whisk!</h1>
              <p>Your matcha journey is about to begin.</p>
            </div>

            <label className={`cozy-field${!hasName ? ' is-needs-name' : ''}${shakeName ? ' is-shaking' : ''}`}>
              <span className="cozy-field-head">
                <span>Your name</span>
                <em className={`cozy-field-badge${hasName ? ' is-ready' : ''}`}>
                  {hasName ? '✓ Ready' : 'Required'}
                </em>
              </span>
              <input
                ref={nameInputRef}
                type="text"
                maxLength={32}
                placeholder="Enter your barista name…"
                value={name}
                aria-invalid={Boolean(nameError)}
                onChange={e => {
                  setName(e.target.value)
                  if (nameError) setNameError(null)
                  if (shakeName) setShakeName(false)
                }}
                required
                autoFocus
              />
            </label>

            {nameError && (
              <div className="cozy-inline-alert is-error" role="alert">
                {nameError}
              </div>
            )}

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

            <div className="cozy-onboard-actions">
              {!hasName && (
                <p className="cozy-onboard-step-hint" aria-live="polite">
                  ↑ Enter your name above to unlock <strong>Continue</strong>
                </p>
              )}
              <button
                type="submit"
                className={`cozy-btn-primary${!hasName ? ' is-locked-hint' : ''}`}
                aria-disabled={!hasName}
                onMouseEnter={() => playSfx('menuHover')}
              >
                {hasName ? 'Continue →' : 'Enter name to continue →'}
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
            </div>
          </form>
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

export function RecoveryCodeModal({
  recoveryCode,
  onClose,
}: {
  recoveryCode: string
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [email, setEmail] = useState('')
  const [marketingOptIn, setMarketingOptIn] = useState(true)
  const [emailStatus, setEmailStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; message?: string }>({ kind: 'idle' })

  const handleCopyCode = async () => {
    playSfx('copy')
    try {
      await navigator.clipboard.writeText(recoveryCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  const handleSaveEmail = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const trimmed = email.trim()
    if (!trimmed) return true
    setEmailStatus({ kind: 'saving' })
    const res = await savePlayerEmail(recoveryCode, trimmed, marketingOptIn)
    if (!res.ok) {
      setEmailStatus({ kind: 'error', message: res.error })
      return false
    }
    playSfx('menuSelect')
    setEmailStatus({ kind: 'ok', message: 'Saved! We’ll keep your café updates cozy.' })
    return true
  }

  const handleContinue = async () => {
    playSfx('menuSelect')
    if (email.trim() && emailStatus.kind !== 'ok') {
      const saved = await handleSaveEmail()
      if (!saved) return
    }
    onClose()
  }

  return (
    <div
      className="cozy-modal-backdrop cozy-onboarding-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Your café recovery code"
    >
      <div className="cozy-modal-card cozy-onboarding-card">
        <div className="cozy-onboard-form">
          <div className="cozy-onboard-hero">
            <span className="cozy-pill-tag">🔑 Level 1 complete</span>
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

          <form onSubmit={handleSaveEmail} className="cozy-email-backup">
            <label className="cozy-field">
              <span>Email for backup &amp; cozy updates (optional)</span>
              <div className="cozy-inline-input">
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value)
                    if (emailStatus.kind !== 'idle') setEmailStatus({ kind: 'idle' })
                  }}
                />
                <button
                  type="submit"
                  className="cozy-btn-secondary"
                  disabled={!email.trim() || emailStatus.kind === 'saving'}
                  onMouseEnter={() => playSfx('menuHover')}
                >
                  {emailStatus.kind === 'saving' ? 'Saving…' : emailStatus.kind === 'ok' ? '✓ Saved' : 'Save'}
                </button>
              </div>
            </label>

            <label className="cozy-checkbox-row">
              <input
                type="checkbox"
                checked={marketingOptIn}
                onChange={e => setMarketingOptIn(e.target.checked)}
              />
              <span>Send me cozy updates &amp; new café drops</span>
            </label>

            {emailStatus.message && (
              <div className={`cozy-inline-alert is-${emailStatus.kind === 'error' ? 'error' : 'ok'}`}>
                {emailStatus.message}
              </div>
            )}
          </form>

          <div className="cozy-onboard-actions">
            <button
              type="button"
              className="cozy-btn-primary"
              disabled={emailStatus.kind === 'saving'}
              onMouseEnter={() => playSfx('menuHover')}
              onClick={handleContinue}
            >
              Continue brewing
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
