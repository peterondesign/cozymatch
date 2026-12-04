const pageStyle = {
  minHeight: '100vh',
  padding: '48px 32px',
  background: '#f9f4eb',
  color: '#3a2a1d',
  fontFamily: 'system-ui, sans-serif',
} as const

const panelStyle = {
  maxWidth: '960px',
  margin: '0 auto',
  padding: '32px',
  borderRadius: '24px',
  background: '#fffaf3',
  border: '1px solid #ead8b6',
  boxShadow: '0 18px 30px rgba(58, 42, 29, 0.08)',
} as const

const sectionStyle = {
  marginTop: '28px',
  paddingTop: '20px',
  borderTop: '1px solid #efe1c7',
} as const

export function MenuPage() {
  return (
    <div style={pageStyle}>
      <div style={panelStyle}>
        <p style={{ margin: 0, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#7a5a3c' }}>
          Menu / Landing Flow
        </p>
        <h1 style={{ margin: '12px 0 8px', fontSize: 'clamp(2.2rem, 5vw, 4rem)', lineHeight: 1.05 }}>
          The town opens with warmth, clarity, and a gentle sense of movement.
        </h1>
        <p style={{ margin: 0, fontSize: '1.1rem', lineHeight: 1.7, color: '#55412d' }}>
          This is the entry experience. It should feel like a calm, handcrafted world with layered navigation and room to breathe.
          The player should understand where they are, what they can do next, and how each destination connects to the rest of the daily rhythm.
        </p>

        <div style={sectionStyle}>
          <h2 style={{ margin: '0 0 12px', fontSize: '1.4rem' }}>Primary menu language</h2>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', lineHeight: 1.8, color: '#4d392d' }}>
            <li>Welcome to the Matcha Park and daily life loop.</li>
            <li>Choose a place to visit: Park, Grocer, Café, Garden.</li>
            <li>Keep labels simple, tactile, and grounded in cozy daily actions.</li>
            <li>Use gentle gold accents to mark primary actions without shouting.</li>
          </ul>
        </div>

        <div style={sectionStyle}>
          <h2 style={{ margin: '0 0 12px', fontSize: '1.4rem' }}>Sample menu copy</h2>
          <p style={{ margin: 0, lineHeight: 1.8, color: '#4d392d' }}>
            “Start your day in the park.”<br />
            “Pick up fresh ingredients for the café.”<br />
            “Visit the garden and collect what is thriving.”<br />
            “Take a quiet break at the matcha counter.”
          </p>
        </div>
      </div>
    </div>
  )
}
