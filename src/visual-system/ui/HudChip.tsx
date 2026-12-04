import type { ReactNode } from 'react'
import { CheckIcon, LockSmallIcon } from './icons'

export type HudChipVariant = 'cocoa' | 'cream' | 'matcha'

export function HudChip({
  variant = 'cream',
  icon,
  children,
  badge,
}: {
  variant?: HudChipVariant
  icon?: ReactNode
  children: ReactNode
  badge?: string
}) {
  return (
    <div className={`cozy-ui-chip cozy-ui-chip--${variant}`}>
      {icon && <span className="cozy-ui-chip-icon">{icon}</span>}
      <span className="cozy-ui-chip-label">{children}</span>
      {badge && <span className="cozy-ui-chip-badge">{badge}</span>}
    </div>
  )
}

export function ProgressBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className="cozy-ui-progress">
      <div
        className="cozy-ui-progress-track"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="cozy-ui-progress-fill" style={{ width: `${clamped}%` }} />
      </div>
      <span className="cozy-ui-progress-value">{clamped}%</span>
    </div>
  )
}

export function StepProgress({ completed, total }: { completed: number; total: number }) {
  return (
    <div className="cozy-ui-steps" aria-label={`Step ${completed} of ${total}`}>
      <div className="cozy-ui-step-dots">
        {Array.from({ length: total }, (_, idx) => (
          <span
            key={idx}
            className={`cozy-ui-step-dot ${idx < completed ? 'is-done' : ''}`}
          />
        ))}
      </div>
      <span className="cozy-ui-step-label">
        {completed}/{total}
      </span>
    </div>
  )
}

export type StatusTagVariant = 'completed' | 'locked' | 'current'

export function StatusTag({
  variant,
  children,
}: {
  variant: StatusTagVariant
  children: ReactNode
}) {
  return (
    <span className={`cozy-ui-tag cozy-ui-tag--${variant}`}>
      {variant === 'completed' && <CheckIcon size={14} />}
      {variant === 'locked' && <LockSmallIcon size={14} />}
      <span>{children}</span>
    </span>
  )
}
