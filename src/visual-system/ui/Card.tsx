import type { CSSProperties, ReactNode } from 'react'
import './styles.css'

export type CozyCardProps = {
  children: ReactNode
  style?: CSSProperties
  className?: string
}

export function CozyCard({ children, style, className = '' }: CozyCardProps) {
  return (
    <section className={`cozy-system-card ${className}`.trim()} style={style}>
      {children}
    </section>
  )
}
