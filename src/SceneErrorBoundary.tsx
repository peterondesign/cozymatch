import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = {
  sceneName?: string
  children: ReactNode
}

type State = {
  error: Error | null
}

function isDebugSurface(): boolean {
  if (import.meta.env.DEV) return true
  if (typeof window === 'undefined') return false
  const host = window.location.hostname
  return (
    host === 'localhost'
    || host === '127.0.0.1'
    || host.includes('preview')
    || host.endsWith('.vercel.app')
    || new URLSearchParams(window.location.search).has('debug')
  )
}

export class SceneErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[SceneErrorBoundary:${this.props.sceneName ?? 'scene'}]`, error, info.componentStack)
    window.dispatchEvent(new CustomEvent('cozy-scene-error', {
      detail: { message: error.message, stack: error.stack },
    }))
  }

  render() {
    if (!this.state.error) return this.props.children

    const showDetails = isDebugSurface()
    return (
      <div
        role="alert"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100dvh',
          padding: 'max(24px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom))',
          background: '#f7efd9',
          color: '#4b3827',
          textAlign: 'center',
          fontFamily: 'ui-rounded, "Nunito", system-ui, sans-serif',
          gap: '12px',
        }}
      >
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>We couldn’t open this scene</h2>
        <p style={{ margin: 0, maxWidth: '380px', fontSize: '0.92rem', opacity: 0.85 }}>
          Graphics ran into a hiccup on this device. Reloading usually clears it right up.
        </p>
        {showDetails && (
          <pre
            style={{
              maxWidth: 'min(520px, 92vw)',
              maxHeight: '160px',
              overflow: 'auto',
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'rgba(75, 56, 39, 0.08)',
              fontSize: '11px',
              textAlign: 'left',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {this.state.error.message}
          </pre>
        )}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 18px',
              borderRadius: '12px',
              border: '1px solid #aeb674',
              background: '#e4e9bb',
              color: '#3f5222',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reload scene
          </button>
          <a
            href="/park"
            style={{
              padding: '10px 18px',
              borderRadius: '12px',
              border: '1px solid rgba(75, 56, 39, 0.25)',
              background: '#fffaf0',
              color: '#4b3827',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            Go to Park
          </a>
        </div>
      </div>
    )
  }
}
