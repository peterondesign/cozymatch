import type { ReactNode } from 'react'

export type CozyBadgeProps = {
  children: ReactNode
  color?: string
}

export function CozyBadge({ children, color = '#7ca94a' }: CozyBadgeProps) {
  return (
    <span className="cozy-system-pill" style={{ background: `${color}22`, color: '#2c4418', borderColor: `${color}55` }}>
      {children}
    </span>
  )
}
