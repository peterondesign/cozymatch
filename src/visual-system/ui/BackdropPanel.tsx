import type { ReactNode } from 'react'

export function CozyBackdrop({
  children,
  className = '',
  onBackdropClick,
}: {
  children: ReactNode
  className?: string
  onBackdropClick?: () => void
}) {
  return (
    <div
      className={`cozy-backdrop ${className}`.trim()}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onBackdropClick?.()
      }}
    >
      {children}
    </div>
  )
}

export function CozyMenuCard({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`cozy-menu-card ${className}`.trim()} aria-label="Cozy Matcha menu card">
      {children}
    </section>
  )
}
