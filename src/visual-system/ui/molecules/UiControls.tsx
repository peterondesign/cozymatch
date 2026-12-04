import type { ReactNode } from 'react'
import { UiButton, UiIconButton } from '../Button'
import { HudChip, ProgressBar, StatusTag, StepProgress } from '../HudChip'

export function PrimaryButtonSet({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-btn-group">{children}</div>
}

export function IconActionSet({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-icon-btn-group">{children}</div>
}

export function HeaderInfo({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-header-pill">{children}</div>
}

export function HudSection({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-chips-row">{children}</div>
}

export function ProgressPanel({ value }: { value: number }) {
  return <ProgressBar value={value} />
}

export function StepPanel({ completed, total }: { completed: number; total: number }) {
  return <StepProgress completed={completed} total={total} />
}

export function TagPanel({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-tags">{children}</div>
}

export function ButtonExample({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-btn-group">{children}</div>
}

export { UiButton, UiIconButton, HudChip, StatusTag }
