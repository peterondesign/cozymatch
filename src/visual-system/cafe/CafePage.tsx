const pageStyle = {
  minHeight: '100vh',
  padding: '42px 24px',
  background: 'linear-gradient(180deg, #fdf5ee 0%, #f3e5d8 100%)',
  color: '#422d20',
  fontFamily: 'system-ui, sans-serif',
} as const

export function CafePage() {
  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 24 }}>
          <div>
            <div style={{ display: 'inline-block', padding: '7px 12px', borderRadius: 999, background: '#f1e2d0', border: '1px solid #e0c3a2', color: '#784d3a', fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700 }}>
              Café / Quiet rituals
            </div>
            <h1 style={{ margin: '14px 0 8px', fontSize: 'clamp(2rem, 4vw, 3.3rem)', lineHeight: 1.08 }}>
              The café is warm, intimate, and quietly efficient.
            </h1>
          </div>
          <button style={{ border: 0, borderRadius: 16, background: 'linear-gradient(180deg, #d8a974 0%, #b8734c 100%)', color: '#fffaf3', padding: '14px 18px', fontWeight: 800, boxShadow: '0 6px 0 rgba(129, 77, 53, 0.7)' }}>
            Brew a cup
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
          {[
            ['Counter', 'A central focal point that grounds the café experience.'],
            ['Tea preparation', 'Visual steps feel visible, repeatable, and satisfying.'],
            ['Guest atmosphere', 'Warm light, simple textures, and relaxed pacing.'],
            ['Menu identity', 'A calm but memorable matcha-forward palette.'],
          ].map(([title, text]) => (
            <div key={title} style={{ background: 'rgba(255,255,255,0.48)', border: '1px solid rgba(118, 84, 51, 0.14)', borderRadius: 20, padding: 20 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.15rem' }}>{title}</h3>
              <p style={{ margin: 0, lineHeight: 1.7, color: '#5a4032' }}>{text}</p>
            </div>
          ))}
        </div>

        <p style={{ marginTop: 28, lineHeight: 1.8, color: '#473329' }}>
          The café should feel slower and more intimate than the grocer or park. It’s a place for process, ritual, and a sense of hospitality.
        </p>
      </div>
    </div>
  )
}
