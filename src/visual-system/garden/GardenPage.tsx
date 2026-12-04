const pageStyle = {
  minHeight: '100vh',
  padding: '42px 24px',
  background: 'linear-gradient(180deg, #edf9ee 0%, #dfeee0 100%)',
  color: '#29482d',
  fontFamily: 'system-ui, sans-serif',
} as const

export function GardenPage() {
  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
          <div>
            <div style={{ display: 'inline-block', padding: '7px 12px', borderRadius: 999, background: '#e6f2d9', border: '1px solid #c7dfb0', color: '#345f2a', fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700 }}>
              Garden / Growth and care
            </div>
            <h1 style={{ margin: '14px 0 8px', fontSize: 'clamp(2rem, 4vw, 3.4rem)', lineHeight: 1.08 }}>
              The garden feels alive, organic, and gently cared for.
            </h1>
          </div>
          <button style={{ border: 0, borderRadius: 16, background: 'linear-gradient(180deg, #cfe5a8 0%, #9ec475 100%)', color: '#23431b', padding: '14px 18px', fontWeight: 800, boxShadow: '0 6px 0 rgba(100, 129, 66, 0.7)' }}>
            Tend the plants
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
          {[
            ['Herbs', 'Soft, organic shapes and a natural rhythm that reads as fresh and alive.'],
            ['Growth cues', 'Clear feedback so the player understands what is thriving and what needs care.'],
            ['Garden rhythm', 'A slower pace than the market, but no less active or rewarding.'],
            ['Seasonal mood', 'Cool greens, floral highlights, and warm dirt tones.'],
          ].map(([title, text]) => (
            <div key={title} style={{ background: 'rgba(255,255,255,0.46)', border: '1px solid rgba(54, 98, 58, 0.14)', borderRadius: 20, padding: 20 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.15rem' }}>{title}</h3>
              <p style={{ margin: 0, lineHeight: 1.7, color: '#375d37' }}>{text}</p>
            </div>
          ))}
        </div>

        <p style={{ marginTop: 28, lineHeight: 1.8, color: '#355a35' }}>
          This page should feel rooted in care and patience. The garden is not an afterthought; it is part of the emotional rhythm of the town.
        </p>
      </div>
    </div>
  )
}
