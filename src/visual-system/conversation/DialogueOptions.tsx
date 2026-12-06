import { useEffect } from 'react'
import { UiButton } from '../ui/Button'
import './conversation.css'

export interface DialogueChoice {
  id: string
  text: string
}

/** Three replies along the bottom of the screen; tap or press 1, 2 or 3. */
export function DialogueOptions({
  options,
  onSelect,
  disabled = false,
}: {
  options: DialogueChoice[]
  onSelect: (id: string) => void
  disabled?: boolean
}) {
  useEffect(() => {
    if (disabled) return
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.target instanceof HTMLInputElement) return
      const index = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(event.code) % 3
      if (index < 0 || !options[index]) return
      event.preventDefault()
      onSelect(options[index].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [disabled, options, onSelect])

  return (
    <div className={`vs-dialogue-options${disabled ? ' is-disabled' : ''}`} role="group" aria-label="Your reply">
      {options.map((option, index) => (
        <UiButton
          key={option.id}
          variant="secondary"
          className="vs-dialogue-option"
          style={{ animationDelay: `${index * 70}ms` }}
          disabled={disabled}
          icon={<kbd>{index + 1}</kbd>}
          onClick={() => onSelect(option.id)}
        >
          {option.text}
        </UiButton>
      ))}
    </div>
  )
}
