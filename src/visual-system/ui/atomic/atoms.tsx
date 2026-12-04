import type { ReactNode } from 'react'

export function SystemHeaderPill({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-header-pill">{children}</div>
}

export function SectionTitle({
  children,
  subtitle,
}: {
  children: ReactNode
  subtitle?: ReactNode
}) {
  return (
    <h2 className="cozy-ui-section-title">
      <span>{children}</span>
      {subtitle ? <span className="cozy-ui-section-subtitle">{subtitle}</span> : null}
    </h2>
  )
}

export function IconBadge({ children }: { children: ReactNode }) {
  return <span className="cozy-ui-chip-icon">{children}</span>
}

export function ProgressRail({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className="cozy-ui-progress" aria-label={`Progress ${clamped}%`}>
      <div className="cozy-ui-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped}>
        <div className="cozy-ui-progress-fill" style={{ width: `${clamped}%` }} />
      </div>
      <span className="cozy-ui-progress-value">{clamped}%</span>
    </div>
  )
}

export function StepDots({ completed, total }: { completed: number; total: number }) {
  return (
    <div className="cozy-ui-steps" aria-label={`Step ${completed} of ${total}`}>
      <div className="cozy-ui-step-dots">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={`cozy-ui-step-dot ${index < completed ? 'is-done' : ''}`} />
        ))}
      </div>
      <span className="cozy-ui-step-label">{completed}/{total}</span>
    </div>
  )
}

export function StatusPill({
  variant,
  children,
}: {
  variant: 'completed' | 'locked' | 'current'
  children: ReactNode
}) {
  return <span className={`cozy-ui-tag cozy-ui-tag--${variant}`}>{children}</span>
}

export function IconTile({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-core-icon-tile">{children}</div>
}
