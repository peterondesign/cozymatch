const pageStyle = {
  minHeight: '100vh',
  padding: '42px 24px',
  background: 'linear-gradient(180deg, #edf8f0 0%, #dfeee3 100%)',
  color: '#294127',
  fontFamily: 'system-ui, sans-serif',
} as const

export function ParkPage() {
  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'inline-block', padding: '7px 12px', borderRadius: 999, background: '#e7f0d5', border: '1px solid #bfd79d', color: '#3d5c2b', fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700 }}>
              Park / Outdoor lifestyle
            </div>
            <h1 style={{ margin: '14px 0 8px', fontSize: 'clamp(2rem, 4vw, 3.5rem)', lineHeight: 1.08 }}>
              The park is soft, open, and rooted in daily rituals.
            </h1>
          </div>
          <button style={{ border: 0, borderRadius: 16, background: 'linear-gradient(180deg, #dceea4 0%, #b6cf64 100%)', color: '#23421a', padding: '14px 18px', fontWeight: 800, boxShadow: '0 6px 0 rgba(104, 134, 55, 0.7)' }}>
            Explore the path
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
          {[
            ['Paths', 'Long, gentle walkways that invite slow movement and discovery.'],
            ['Bench moments', 'Places to pause, breathe, and observe the town in motion.'],
            ['Garden edge', 'A visual transition between nature and human-made spaces.'],
            ['Light and weather', 'Warm daylight and cool evening tones that shift with time.'],
          ].map(([title, text]) => (
            <div key={title} style={{ borderRadius: 22, background: 'rgba(255,255,255,0.4)', border: '1px solid rgba(45, 88, 47, 0.15)', padding: 20 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.15rem' }}>{title}</h3>
              <p style={{ margin: 0, lineHeight: 1.7, color: '#3e563a' }}>{text}</p>
            </div>
          ))}
        </div>

        <p style={{ marginTop: 28, lineHeight: 1.8, color: '#395539' }}>
          This page should feel like a calm outdoor extension of the town. It shouldn’t compete with the UI; instead, it should frame the world with air,
          texture, and a sense of small, pleasant rituals.
        </p>
      </div>
    </div>
  )
}
