import type { ReactNode } from 'react'
import './styles.css'

export type CozyPanelProps = {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
}

export function CozyPanel({ title, subtitle, actions, children }: CozyPanelProps) {
  return (
    <div className="cozy-system-shell cozy-system-card cozy-system-panel">
      <div className="cozy-system-header">
        <div>
          <h3 className="cozy-system-title">{title}</h3>
          {subtitle && <p className="cozy-system-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="cozy-system-actions">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
