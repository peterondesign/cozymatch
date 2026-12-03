export const MATCHA_DURATION = 4800
export const matchaSteps = [
  'Gathering ingredients', 'Sifting matcha', 'Whisking with care',
  'Adding creamy milk', 'A little finishing touch', 'Your matcha is ready',
]

type Paint = string | CanvasGradient
const TAU = Math.PI * 2

/** Original canvas artwork, shared by the live loader and deterministic GIF exporter. */
export function drawMatcha(ctx: CanvasRenderingContext2D, elapsed: number, night: boolean) {
  const t = (elapsed % MATCHA_DURATION) / MATCHA_DURATION
  const stage = Math.min(5, Math.floor(t * 6))
  const phase = t * 6 - stage
  const W = 480
  const H = 360
  ctx.save()
  ctx.clearRect(0, 0, W, H)
  const gradient = (x: number, y: number, x2: number, y2: number, stops: string[]) => {
    const g = ctx.createLinearGradient(x, y, x2, y2)
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c))
    return g
  }
  const round = (x: number, y: number, w: number, h: number, r: number, fill: Paint) => {
    ctx.fillStyle = fill
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill()
  }
  const oval = (x: number, y: number, rx: number, ry: number, fill: Paint) => {
    ctx.fillStyle = fill
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill()
  }
  const line = (points: number[], color: string, width: number) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.stroke()
  }
  const leaf = (x: number, y: number, size: number, color: string, angle = -0.5) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle)
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, size)
    ctx.bezierCurveTo(-size, 0, -size, -size, 0, -size)
    ctx.bezierCurveTo(size, -size, size, 0, 0, size); ctx.fill()
    line([0, size * 0.6, 0, -size * 0.7], '#ffffff66', 1)
    ctx.restore()
  }
  const sparkle = (x: number, y: number, r: number) => {
    ctx.fillStyle = '#ffe8a4'
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.15, y - r * 0.15, x + r, y)
    ctx.quadraticCurveTo(x + r * 0.15, y + r * 0.15, x, y + r)
    ctx.quadraticCurveTo(x - r * 0.15, y + r * 0.15, x - r, y)
    ctx.quadraticCurveTo(x - r * 0.15, y - r * 0.15, x, y - r); ctx.fill()
  }

  // Softly lit miniature shop behind the preparation counter.
  round(0, 0, W, H, 24, gradient(0, 0, 0, H, night ? ['#17253a', '#354439', '#5b452f'] : ['#dbb876', '#a8ad57', '#e3b46d']))
  round(145, 0, 232, 210, 8, gradient(145, 0, 370, 220, night ? ['#253b37', '#384937'] : ['#8c9f45', '#b6ba64']))
  for (const x of [36, 380]) {
    round(x, 65, 66, 122, 3, '#725132')
    round(x + 5, 70, 56, 111, 2, night ? '#473e32' : '#c08e52')
    for (const y of [102, 144, 182]) {
      round(x + 2, y, 62, 5, 1, '#906437')
      for (let k = 0; k < 3; k++) {
        round(x + 9 + k * 16, y - 22 - k % 2 * 6, 11, 22 + k % 2 * 6, 3, ['#e1ddac', '#d2bd86', '#b5c882'][k])
        round(x + 9 + k * 16, y - 23 - k % 2 * 6, 11, 4, 1, '#978556')
      }
    }
  }
  round(108, 25, 30, 70, 8, night ? '#1b294c' : '#cfecda')
  if (night) {
    oval(127, 40, 6, 6, '#fff0bd')
    for (let i = 0; i < 7; i++) oval(112 + (i * 13) % 23, 35 + (i * 19) % 55, 0.8, 0.8, '#d6e1ff')
  }
  line([123, 27, 123, 92], '#91733b', 3)
  line([110, 60, 136, 60], '#91733b', 3)
  // Warm hanging lantern and leaf logo.
  const glow = ctx.createRadialGradient(324, 58, 2, 324, 58, 75)
  glow.addColorStop(0, night ? '#ffc56466' : '#fff3b833'); glow.addColorStop(1, '#ffc56400')
  ctx.fillStyle = glow; ctx.fillRect(240, 0, 170, 150)
  line([324, 0, 324, 39], '#5d442c', 3)
  round(310, 38, 28, 38, 7, gradient(310, 38, 338, 76, ['#fff0ad', '#e9b65a']))
  round(307, 35, 34, 5, 2, '#735234')
  round(307, 75, 34, 5, 2, '#735234')
  leaf(236, 58, 14, '#e8e7ab', -0.45); leaf(259, 52, 12, '#f3edbf', 0.65)

  // Potted greenery at the back and a satin-grain wooden worktop.
  for (let i = 0; i < 7; i++) {
    oval(27 + Math.sin(i * 2) * 13, 184 - i * 5, 11, 19, i % 2 ? '#6d9346' : '#93ac58')
  }
  round(12, 180, 31, 31, 8, '#b78c5d')
  round(0, 202, W, 158, 0, gradient(0, 202, 0, H, night ? ['#ab7948', '#805331'] : ['#e4b46e', '#c68a49']))
  for (let i = 0; i < 18; i++) {
    ctx.globalAlpha = 0.12
    ctx.strokeStyle = i % 2 ? '#fff0c1' : '#7b4e28'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, 211 + i * 8)
    ctx.bezierCurveTo(150, 203 + i * 8, 330, 220 + i * 8, 480, 210 + i * 8); ctx.stroke()
  }
  ctx.globalAlpha = 1
  // Linen and matcha tin stay in frame through all six steps.
  round(25, 269, 119, 49, 8, '#e8dfb4')
  for (let i = 0; i < 7; i++) line([32 + i * 17, 271, 32 + i * 17, 316], '#a6b96e88', 2)
  for (let i = 0; i < 3; i++) line([26, 277 + i * 16, 141, 277 + i * 16], '#a6b96e88', 2)
  oval(82, 292, 35, 9, '#64452844')
  round(54, 222, 53, 65, 10, gradient(54, 222, 108, 280, ['#adba63', '#667f33']))
  oval(80, 222, 26, 8, '#c6cf82')
  round(60, 242, 40, 28, 4, '#ebe5bd')
  leaf(81, 255, 7, '#789641')
  oval(80, 216, 28, 9, '#a3b65d')
  oval(80, 214, 24, 6, '#bdca7a')

  const cupX = 250
  const cupY = 257
  oval(cupX + 4, 309, 102, 17, '#64452833')
  oval(cupX, 303, 108, 16, '#be9259')
  oval(cupX, 300, 103, 14, '#d7ae70')
  if (stage === 5) {
    ctx.lineWidth = 12; ctx.strokeStyle = '#d7c18d'
    ctx.beginPath(); ctx.ellipse(348, 268, 22, 27, 0.6, -1.6, 1.65); ctx.stroke()
    ctx.lineWidth = 5; ctx.strokeStyle = '#fff1cc'; ctx.stroke()
  }
  // Bowl silhouette with a raised foot, shaded ceramic body and elliptical lip.
  oval(cupX, 301, 39, 9, '#d5bd85')
  round(cupX - 30, 288, 60, 13, 6, '#dfc795')
  ctx.fillStyle = gradient(cupX - 95, 235, cupX + 95, 305, ['#fff3d4', '#eee0b7', '#c4a66f'])
  ctx.beginPath(); ctx.moveTo(cupX - 98, 239)
  ctx.bezierCurveTo(cupX - 91, 314, cupX + 82, 329, cupX + 98, 239)
  ctx.closePath(); ctx.fill()
  oval(cupX, 239, 100, 36, '#fff4d6')
  oval(cupX, 240, 90, 29, gradient(cupX, 214, cupX, 266, ['#7f963c', '#c1ce62', '#93ac3c']))
  if (stage < 2) {
    oval(cupX, 241, 87, 27, '#e5d7ac')
    ctx.fillStyle = '#9db537'; ctx.beginPath(); ctx.moveTo(200, 247)
    ctx.quadraticCurveTo(224, 235 - phase * 14, 246, 224)
    ctx.quadraticCurveTo(266, 228, 295, 249); ctx.closePath(); ctx.fill()
    for (let i = 0; i < 26; i++) oval(217 + (i * 19) % 67, 241 + (i * 7) % 9, 1, 0.6, '#bfd15c')
  }
  // Small embossed leaf on the bowl.
  leaf(cupX - 5, 281, 10, '#8e9d45', -0.45)
  leaf(cupX + 8, 278, 7, '#a3ad54', 0.5)

  if (stage === 0) {
    const lift = Math.sin(phase * Math.PI) * 7
    ctx.save(); ctx.translate(375, 221 - lift); ctx.rotate(-0.15)
    round(-22, -32, 45, 70, 15, gradient(-22, -32, 24, 38, ['#fff5d5', '#d7c59b']))
    oval(0, -30, 19, 7, '#c4b58a')
    ctx.strokeStyle = '#e2ce9d'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(28, 1, 15, 21, 0, -1.8, 1.8); ctx.stroke()
    ctx.restore()
    for (let i = 0; i < 3; i++) sparkle(146 + i * 10, 201 + Math.sin(i + phase * TAU) * 8, 3 + i)
  }
  if (stage === 1) {
    const shake = Math.sin(phase * TAU * 3) * 7
    ctx.save(); ctx.translate(254 + shake, 159)
    line([48, -1, 113, -38], '#b68140', 13)
    oval(0, 0, 57, 19, '#b59964'); oval(0, -4, 57, 19, '#f3e5b7'); oval(0, -3, 50, 14, '#b5a476')
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, -3, 49, 13, 0, 0, TAU); ctx.clip()
    for (let i = -10; i < 11; i++) {
      line([i * 6, -18, i * 6 + 22, 16], '#f9e9bd', 0.8)
      line([i * 6, -18, i * 6 - 22, 16], '#f9e9bd', 0.8)
    }
    ctx.restore(); oval(0, -5, 24, 8, '#a8bd45'); ctx.restore()
    for (let i = 0; i < 36; i++) {
      const fall = (phase * 3 + i / 36) % 1
      ctx.globalAlpha = Math.sin(fall * Math.PI)
      oval(252 + Math.sin(i * 8.3) * 33 + shake * 0.5, 177 + fall * 60, 1.3, 2, '#c4d65d')
    }
    ctx.globalAlpha = 1
  }
  if (stage === 2) {
    const swirl = phase * TAU * 3
    const wx = 250 + Math.sin(swirl) * 27
    const wy = 227 + Math.cos(swirl) * 5
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(Math.sin(swirl) * 0.2 + 0.3)
    for (let i = 0; i < 13; i++) {
      const x = (i - 6) * 4
      ctx.strokeStyle = i % 2 ? '#d3a959' : '#f6d990'; ctx.lineWidth = 2.8
      ctx.beginPath(); ctx.moveTo((i - 6) * 0.8, -75)
      ctx.bezierCurveTo(x * 0.6, -32, x * 1.8, -5, x * 0.4, 6); ctx.stroke()
    }
    round(-10, -120, 20, 53, 5, gradient(-10, -120, 10, -70, ['#f5d894', '#c5964e']))
    round(-10, -73, 20, 5, 2, '#67502e')
    ctx.restore()
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = '#dce99599'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.ellipse(249, 242, 43 + i * 14, 10 + i * 3, 0, swirl + i, swirl + i + 2.5); ctx.stroke()
    }
  }
  if (stage >= 3) {
    const reveal = stage === 3 ? phase : 1
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = '#f9f0c4'; ctx.lineWidth = (7 - i) * reveal
      ctx.beginPath(); ctx.ellipse(cupX, 240, 19 + i * 15 * reveal, 5 + i * 4 * reveal, 0.05, 0.1, TAU - 0.1); ctx.stroke()
    }
    if (stage === 3) {
      ctx.save(); ctx.translate(364, 148); ctx.rotate(-0.65)
      round(-23, -35, 58, 77, 16, gradient(-23, -35, 35, 42, ['#fff4d3', '#ddc79a']))
      ctx.fillStyle = '#fff4d3'; ctx.beginPath(); ctx.moveTo(-22, -20); ctx.lineTo(-45, -29); ctx.lineTo(-25, 8); ctx.fill()
      ctx.strokeStyle = '#e5cea0'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(44, 2, 18, 24, 0, -1.8, 1.8); ctx.stroke()
      leaf(5, 7, 9, '#8da04d'); ctx.restore()
      ctx.strokeStyle = '#fff6db'; ctx.lineWidth = 9; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(314, 153); ctx.bezierCurveTo(290, 170, 273, 197, 250 + Math.sin(phase * TAU) * 13, 239); ctx.stroke()
    }
    if (stage >= 4) {
      const revealArt = stage === 4 ? Math.min(1, phase * 1.6) : 1
      ctx.save(); ctx.translate(cupX, 239); ctx.scale(revealArt, revealArt * 0.42)
      for (let i = 0; i < 4; i++) {
        leaf(-10 - i * 5, 23 - i * 15, 12 - i, '#fff8d8', -0.9)
        leaf(10 + i * 5, 23 - i * 15, 12 - i, '#fff8d8', 0.9)
      }
      line([0, 45, 0, -39], '#fff8d8', 4); ctx.restore()
      for (let i = 0; i < 5; i++) sparkle(137 + (i * 59) % 235, 182 + Math.sin(i * 4 + phase * TAU) * 17, (3 + Math.sin(phase * TAU + i) * 2) * (stage === 5 ? 1 : phase))
    }
  }
  if (stage === 5) {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = '#fff5db'; ctx.globalAlpha = 0.35
      ctx.lineWidth = 5; ctx.lineCap = 'round'
      ctx.beginPath(); const x = cupX - 23 + i * 23
      ctx.moveTo(x, 199)
      ctx.bezierCurveTo(x + Math.sin(phase * TAU + i) * 20, 175, x - 18, 168, x + Math.sin(phase * TAU + i + 1) * 17, 146 - i * 5); ctx.stroke()
    }
    ctx.globalAlpha = 1
    for (let i = 0; i < 5; i++) {
      oval(360 + Math.cos(i * TAU / 5) * 8, 302 + Math.sin(i * TAU / 5) * 8, 6, 7, '#fff3cd')
    }
    oval(360, 302, 4, 4, '#e6b151')
  }
  // Subtle warm vignette makes the illustration feel like a tiny lit set.
  const vignette = ctx.createRadialGradient(240, 210, 120, 240, 210, 320)
  vignette.addColorStop(0, '#40261400'); vignette.addColorStop(1, night ? '#07122966' : '#86502122')
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H)
  ctx.restore()
}
