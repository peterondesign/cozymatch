import type { ReactNode } from 'react'

export function ButtonGroup({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-btn-group">{children}</div>
}

export function IconButtonGroup({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-icon-btn-group">{children}</div>
}

export function HudChipRow({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-chips-row">{children}</div>
}

export function TaskStatusRow({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-tags">{children}</div>
}

export function CoreIconGrid({ children }: { children: ReactNode }) {
  return <div className="cozy-ui-core-icons-grid">{children}</div>
}
