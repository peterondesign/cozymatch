const pageStyle = {
  minHeight: '100vh',
  padding: '42px 24px',
  background: 'linear-gradient(180deg, #f6f3fb 0%, #e9e0f1 100%)',
  color: '#332d3d',
  fontFamily: 'system-ui, sans-serif',
} as const

export function CharactersPage() {
  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
          <div>
            <div style={{ display: 'inline-block', padding: '7px 12px', borderRadius: 999, background: '#ece4f8', border: '1px solid #d1c0e8', color: '#524d72', fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700 }}>
              Characters / Mood and motion
            </div>
            <h1 style={{ margin: '14px 0 8px', fontSize: 'clamp(2rem, 4vw, 3.2rem)', lineHeight: 1.08 }}>
              Characters should feel soft, readable, and socially warm.
            </h1>
          </div>
          <button style={{ border: 0, borderRadius: 16, background: 'linear-gradient(180deg, #d7c7fb 0%, #b39ddf 100%)', color: '#2d2542', padding: '14px 18px', fontWeight: 800, boxShadow: '0 6px 0 rgba(104, 81, 151, 0.7)' }}>
            Meet the town
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
          {[
            ['Silhouette', 'Distinct pose and body language without needing heavy detail.'],
            ['Color', 'A soft palette that fits the cozy world while staying readable.'],
            ['Expression', 'Simple gestures and posture carry mood more than face detail.'],
            ['Movement', 'A gentle rhythm keeps the town feeling alive without chaos.'],
          ].map(([title, text]) => (
            <div key={title} style={{ background: 'rgba(255,255,255,0.46)', border: '1px solid rgba(70, 58, 94, 0.15)', borderRadius: 20, padding: 20 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: '1.15rem' }}>{title}</h3>
              <p style={{ margin: 0, lineHeight: 1.7, color: '#4b3f5b' }}>{text}</p>
            </div>
          ))}
        </div>

        <p style={{ marginTop: 28, lineHeight: 1.8, color: '#41374f' }}>
          Character design should support the town’s emotional tone: grounded, friendly, and legible at a glance. The goal is not realism, but living warmth.
        </p>
      </div>
    </div>
  )
}
