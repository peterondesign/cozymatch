import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { UiIconButton } from './visual-system/ui/Button'

export type Movement = { up: boolean; down: boolean; left: boolean; right: boolean }
export const emptyMovement = (): Movement => ({ up: false, down: false, left: false, right: false })

export function useAnimatedNumber(value: number) {
  const [display, setDisplay] = useState(value)
  const shown = useRef(value)
  useEffect(() => {
    const from = shown.current
    if (from === value) return
    let frame = 0
    let start: number | null = null
    const animate = (now: number) => {
      start ??= now
      const progress = Math.min((now - start) / 800, 1)
      const next = Math.round(from + (value - from) * progress)
      shown.current = next
      setDisplay(next)
      if (progress < 1) frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return display
}

type DPadProps = {
  movement: RefObject<Movement>
  /** Grocer turns on left/right; the park walks. */
  horizontalVerb?: 'Turn' | 'Move'
  /** Adds the four diagonal buttons for 8-direction movement. */
  diagonals?: boolean
}

const arrows = { up: '▲', down: '▼', left: '◀', right: '▶' }

export function DPad({ movement, horizontalVerb = 'Turn', diagonals = false }: DPadProps) {
  const start = (...directions: (keyof Movement)[]) => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    directions.forEach(direction => { movement.current[direction] = true })
  }
  const end = (...directions: (keyof Movement)[]) => () => {
    directions.forEach(direction => { movement.current[direction] = false })
  }
  const button = (key: string, className: string, label: string, glyph: string, ...directions: (keyof Movement)[]) =>
    <UiIconButton
      key={key}
      label={label}
      className={className}
      data-dir={directions.length === 1 ? ({ up: 'fwd', down: 'back', left: 'left', right: 'right' } as const)[directions[0]] : undefined}
      onPointerDown={start(...directions)}
      onPointerUp={end(...directions)}
      onPointerCancel={end(...directions)}
      onLostPointerCapture={end(...directions)}
    >
      {glyph}
    </UiIconButton>
  return <div className={`dpad${diagonals ? ' dpad-eight' : ''}`} aria-label="Movement controls">
    {(['up', 'left', 'down', 'right'] as const).map(direction =>
      button(direction, `dpad-${direction}`, `${direction === 'left' || direction === 'right' ? horizontalVerb : 'Move'} ${direction}`, arrows[direction], direction))}
    {diagonals && ([['up', 'left'], ['up', 'right'], ['down', 'left'], ['down', 'right']] as const).map(([a, b]) =>
      button(`${a}-${b}`, `dpad-${a}-${b}`, `Move ${a} ${b}`, '•', a, b))}
  </div>
}

type HudProps = {
  title: string
  titleIcon: string
  coins: number
  /** Increment to play the spend animation for `spent`. */
  spendKey?: number
  spent?: number
  leave: { href: string; label: string; near?: boolean }
  notice?: string | null
  movement: RefObject<Movement>
  horizontalVerb?: 'Turn' | 'Move'
  diagonals?: boolean
  hint?: ReactNode
  children?: ReactNode
}

/** Shared top bar, notice, D-pad and hint used by every scene. Scene-specific controls go in `children`. */
export function Hud({ title, titleIcon, coins, spendKey = 0, spent = 0, leave, notice, movement, horizontalVerb, diagonals, children }: HudProps) {
  const displayCoins = useAnimatedNumber(coins)
  return <>
    <div className="topbar">
      <div className="title-pill"><span>{titleIcon}</span> {title}</div>
      <a className={`leave-button${leave.near ? ' leave-button-near' : ''}`} href={leave.href}>{leave.label}</a>
      <div className="coin-pill"><span>✦</span> {displayCoins}{spendKey > 0 && <b key={spendKey} className="coin-spent">−{spent}</b>}</div>
    </div>
    {notice && <div className="notice" role="status">{notice}</div>}
    {children}
    <DPad movement={movement} horizontalVerb={horizontalVerb} diagonals={diagonals} />
  </>
}
