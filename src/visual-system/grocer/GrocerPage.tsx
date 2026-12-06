import { App as PlayableGrocer } from '../../App'

const pageStyle = {
  minHeight: '100vh',
  padding: '42px 24px',
  background: 'linear-gradient(180deg, #fff9ef 0%, #f8e9cd 100%)',
  color: '#4a2f1d',
  fontFamily: 'system-ui, sans-serif',
} as const

export function GrocerPage({ playable = false }: { playable?: boolean }) {
  if (playable) return <PlayableGrocer />

  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
          <div>
            <div style={{ display: 'inline-block', padding: '7px 12px', borderRadius: 999, background: '#f9ebd2', border: '1px solid #edc98d', color: '#7a4b2d', fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700 }}>
              Grocer / Daily shopping
            </div>
            <h1 style={{ margin: '14px 0 8px', fontSize: 'clamp(2rem, 4vw, 3.4rem)', lineHeight: 1.08 }}>
              A grocery scene built around cheerful rhythm and clear choices.
            </h1>
          </div>
          <button style={{ border: 0, borderRadius: 16, background: 'linear-gradient(180deg, #f9d084 0%, #e6ac4d 100%)', color: '#492b14', padding: '14px 18px', fontWeight: 800, boxShadow: '0 6px 0 rgba(172, 117, 33, 0.7)' }}>
            Add to cart
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
          {[
            ['Fresh produce', 'Warm fruit and market colors with recognizably stocked shelves.'],
            ['Ingredient selection', 'Simple, readable items that feel pleasant to browse and choose.'],
            ['Checkout moments', 'A clear flow with quick visual feedback and good hierarchy.'],
            ['Shared pantry', 'The player’s choices travel beyond the current room and feel persistent.'],
          ].map(([title, text]) => (
            <div key={title} style={{ background: 'rgba(255,255,255,0.58)', border: '1px solid rgba(97, 62, 39, 0.12)', borderRadius: 20, padding: 20 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.15rem' }}>{title}</h3>
              <p style={{ margin: 0, lineHeight: 1.7, color: '#614833' }}>{text}</p>
            </div>
          ))}
        </div>

        <p style={{ marginTop: 28, lineHeight: 1.8, color: '#56402b' }}>
          This page should feel structured and lively. The shelves should be obvious, the basket should be satisfying to use, and the world should remain legible even when the player is moving quickly.
        </p>
      </div>
    </div>
  )
}
