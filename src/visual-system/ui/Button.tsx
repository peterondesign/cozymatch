import type { ButtonHTMLAttributes, ReactNode } from 'react'
import './styles.css'

export type CozyButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode
  tone?: 'gold' | 'sage' | 'cocoa' | 'sand'
}

export function CozyButton({ children, tone = 'gold', style, ...props }: CozyButtonProps) {
  const palette = {
    gold: { background: 'linear-gradient(180deg, #f6db8a 0%, #efb64d 100%)', color: '#472d18' },
    sage: { background: 'linear-gradient(180deg, #dfecc7 0%, #b6d07d 100%)', color: '#2a4318' },
    cocoa: { background: 'linear-gradient(180deg, #8d6444 0%, #68412a 100%)', color: '#fff8ee' },
    sand: { background: 'linear-gradient(180deg, #f3e7d2 0%, #e2c694 100%)', color: '#533b28' },
  }[tone]

  return (
    <button
      className="cozy-system-button"
      style={{ ...palette, ...style }}
      {...props}
    >
      {children}
    </button>
  )
}

export type UiButtonVariant = 'primary' | 'secondary' | 'tertiary'

export type UiButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: UiButtonVariant
  icon?: ReactNode
  children: ReactNode
}

export function UiButton({
  variant = 'primary',
  icon,
  children,
  className = '',
  type = 'button',
  ...props
}: UiButtonProps) {
  return (
    <button
      type={type}
      className={`cozy-ui-btn cozy-ui-btn--${variant} ${className}`.trim()}
      {...props}
    >
      {icon && <span className="cozy-ui-btn-icon">{icon}</span>}
      <span>{children}</span>
    </button>
  )
}

export type UiIconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  children: ReactNode
}

export function UiIconButton({
  label,
  children,
  className = '',
  type = 'button',
  ...props
}: UiIconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`cozy-ui-icon-btn ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  )
}

