import { useToastStore } from './toastStore'
import '../visual-system/ui/styles.css'
import './general-toast.css'

export function GeneralToastViewport() {
  const toasts = useToastStore(state => state.toasts)
  const dismiss = useToastStore(state => state.dismiss)

  if (!toasts.length) return null

  return (
    <div className="cozy-general-toasts" aria-live="polite" aria-label="Game notices">
      {toasts.map(toast => (
        <button
          type="button"
          key={toast.id}
          className={`cozy-general-toast is-${toast.tone}`}
          onClick={() => dismiss(toast.id)}
          style={{ '--toast-life': `${toast.duration}ms` } as React.CSSProperties}
        >
          <span className="cozy-general-toast-icon" aria-hidden>
            {toast.tone === 'success' ? '✓' : toast.tone === 'error' ? '!' : toast.tone === 'warning' ? '!' : 'i'}
          </span>
          <span className="cozy-general-toast-copy">
            <strong>{toast.title}</strong>
            {toast.detail && <small>{toast.detail}</small>}
          </span>
          <span className="cozy-general-toast-bar" aria-hidden />
        </button>
      ))}
    </div>
  )
}
