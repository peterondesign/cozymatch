import './conversation.css'

/** "2 of 3": a quiet reminder of where the conversation is. */
export function DialogueProgress({ current, total = 3 }: { current: number; total?: number }) {
  const step = Math.min(total, Math.max(1, current))
  return (
    <div className="vs-dialogue-progress" aria-label={`Decision ${step} of ${total}`}>
      <span className="vs-dialogue-progress-dots" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < step - 1 ? 'is-done' : i === step - 1 ? 'is-current' : ''} />
        ))}
      </span>
      <span>{step} of {total}</span>
    </div>
  )
}
