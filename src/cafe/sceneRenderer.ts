import type { CustomerSpec, Recipe, VisualStepKind } from './recipes'

export type CustomerMood = 'neutral' | 'curious' | 'happy' | 'excited' | 'worried' | 'disappointed'

export type CafeRenderState = {
  night: boolean
  recipe: Recipe
  customer: CustomerSpec
  /** 0 = far down path, 1 = standing at counter */
  customerPresence: number
  customerWalking: boolean
  customerMood: CustomerMood
  completedSteps: number
  activeStepVisual: VisualStepKind | null
  /** 0..1 live progress inside active minigame */
  actionProgress: number
  /** Timestamp (ms) of last tactile input pulse */
  lastPulseAt: number
  /** Current pointer/whisk x/y (-1..1) for followBall & spinAlign */
  cursorX: number
  cursorY: number
  /** Bowl rotation angle (radians) */
  bowlAngle: number
  /** 0..1 slide drink forward toward customer on serve */
  serveSlide: number
  /** Quality 0..100 influences foam sheen, sparkles, or spill tint */
  quality: number
  /** Last step grade burst feedback */
  burstText: string | null
  burstColor: string
  burstAt: number
  /** Spill/messy visual shake */
  messyCount: number
}

const W = 1600
const H = 900
const TAU = Math.PI * 2

type Petal = { x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number; alpha: number }

export class CafeSceneRenderer {
  private petals: Petal[] = []

  constructor() {
    for (let i = 0; i < 24; i++) {
      this.petals.push({
        x: Math.random() * W,
        y: Math.random() * 540,
        vx: 14 + Math.random() * 20,
        vy: 10 + Math.random() * 14,
        r: 4 + Math.random() * 5,
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 1.4,
        alpha: 0.45 + Math.random() * 0.45,
      })
    }
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number, now: number, state: CafeRenderState) {
    const t = now * 0.001
    ctx.save()
    ctx.clearRect(0, 0, width, height)

    // Cover-fit virtual 1600x900 canvas while keeping counter center framed.
    const scale = Math.max(width / W, height / H)
    const offsetX = (width - W * scale) * 0.5
    const offsetY = (height - H * scale) * 0.46
    ctx.translate(offsetX, offsetY)
    ctx.scale(scale, scale)

    this.drawParkBackdrop(ctx, t, state.night)
    this.drawPetals(ctx, t)
    this.drawCustomer(ctx, t, state)
    this.drawWindowFrame(ctx, t, state.night)
    this.drawCounterTop(ctx, t, state.night)
    this.drawSideProps(ctx, t, state.recipe)
    this.drawPrepStation(ctx, t, now, state)
    this.drawForegroundTowel(ctx)
    this.drawBurstFeedback(ctx, now, state)

    ctx.restore()
  }

  private drawParkBackdrop(ctx: CanvasRenderingContext2D, t: number, night: boolean) {
    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, 420)
    if (night) {
      sky.addColorStop(0, '#182346')
      sky.addColorStop(0.55, '#2b3b67')
      sky.addColorStop(1, '#495a7a')
    } else {
      sky.addColorStop(0, '#9bd2ee')
      sky.addColorStop(0.55, '#cfe9c8')
      sky.addColorStop(1, '#f4e7b8')
    }
    ctx.fillStyle = sky
    ctx.fillRect(220, 60, 1160, 480)

    if (night) {
      // Twinkling stars & crescent moon
      ctx.fillStyle = '#fff5d0'
      ctx.beginPath()
      ctx.arc(1180, 155, 22, 0, TAU)
      ctx.fill()
      ctx.fillStyle = '#23325a'
      ctx.beginPath()
      ctx.arc(1189, 149, 19, 0, TAU)
      ctx.fill()
      for (let i = 0; i < 24; i++) {
        const sx = 270 + ((i * 137) % 1060)
        const sy = 95 + ((i * 61) % 150)
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + i))
        ctx.fillStyle = `rgba(255,248,214,${tw.toFixed(2)})`
        ctx.beginPath()
        ctx.arc(sx, sy, 1.8, 0, TAU)
        ctx.fill()
      }
    } else {
      // Soft golden sun glow
      const sun = ctx.createRadialGradient(800, 175, 20, 800, 175, 380)
      sun.addColorStop(0, 'rgba(255, 249, 204, 0.72)')
      sun.addColorStop(1, 'rgba(255, 249, 204, 0)')
      ctx.fillStyle = sun
      ctx.fillRect(260, 60, 1080, 400)
    }

    // Distant park trees & foliage silhouettes
    const hill = ctx.createLinearGradient(0, 290, 0, 560)
    if (night) {
      hill.addColorStop(0, '#2a4134')
      hill.addColorStop(1, '#1f3327')
    } else {
      hill.addColorStop(0, '#97bf5b')
      hill.addColorStop(0.6, '#b1d16d')
      hill.addColorStop(1, '#8fb44e')
    }
    ctx.fillStyle = hill
    ctx.beginPath()
    ctx.moveTo(220, 355)
    ctx.quadraticCurveTo(560, 315, 840, 340)
    ctx.quadraticCurveTo(1140, 360, 1380, 330)
    ctx.lineTo(1380, 560)
    ctx.lineTo(220, 560)
    ctx.closePath()
    ctx.fill()

    // Cherry blossom trees in mid-ground
    this.drawBlossomTree(ctx, 450, 330, 1.05, night, t)
    this.drawBlossomTree(ctx, 1185, 315, 1.15, night, t + 1.3)
    this.drawGreenTree(ctx, 645, 332, 0.78, night)
    this.drawGreenTree(ctx, 975, 335, 0.85, night)

    // Distant tea-house garden gate (right-center)
    this.drawGardenGate(ctx, 1140, 335, night)

    // Winding sandy park path leading to counter
    const pathGrad = ctx.createLinearGradient(0, 345, 0, 560)
    pathGrad.addColorStop(0, night ? '#766b5c' : '#efe1bc')
    pathGrad.addColorStop(1, night ? '#5f5547' : '#e1cca0')
    ctx.fillStyle = pathGrad
    ctx.beginPath()
    ctx.moveTo(760, 346)
    ctx.bezierCurveTo(855, 385, 920, 430, 895, 560)
    ctx.lineTo(665, 560)
    ctx.bezierCurveTo(725, 445, 765, 395, 725, 346)
    ctx.closePath()
    ctx.fill()

    // Wooden park bench on left lawn
    this.drawBench(ctx, 480, 382, night)

    // Wooden garden fence & arched gate on right
    this.drawFence(ctx, 300, 425, 180, night)
    this.drawFence(ctx, 1085, 415, 240, night)
    this.drawArchedGate(ctx, 1190, 470, night)

    // Glowing park lanterns
    this.drawParkLantern(ctx, 1030, 335, 0.65, t, night)
    this.drawParkLantern(ctx, 1250, 340, 0.72, t + 0.8, night)

    // Flowering bushes along foreground edge
    this.drawBush(ctx, 415, 488, 68, night)
    this.drawBush(ctx, 565, 496, 52, night)
    this.drawBush(ctx, 1035, 490, 62, night)
  }

  private drawBlossomTree(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, night: boolean, t: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    // Trunk
    ctx.fillStyle = night ? '#4a372f' : '#7b5540'
    ctx.beginPath()
    ctx.moveTo(-12, 0)
    ctx.quadraticCurveTo(-8, -55, -18, -95)
    ctx.lineTo(-4, -95)
    ctx.quadraticCurveTo(4, -55, 12, 0)
    ctx.closePath()
    ctx.fill()
    // Swaying pink canopy puffs
    const sway = Math.sin(t * 0.9) * 3
    const puffs = [
      [-48, -110, 52], [8, -126, 62], [58, -104, 48],
      [-15, -88, 46], [34, -84, 42],
    ]
    for (const [px, py, r] of puffs) {
      const grad = ctx.createRadialGradient(px + sway - 10, py - 10, 6, px + sway, py, r)
      if (night) {
        grad.addColorStop(0, '#c68ca4')
        grad.addColorStop(1, '#794e69')
      } else {
        grad.addColorStop(0, '#ffd4e0')
        grad.addColorStop(0.65, '#f4a2b8')
        grad.addColorStop(1, '#df829c')
      }
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(px + sway, py, r, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawGreenTree(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, night: boolean) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    ctx.fillStyle = night ? '#3c2e26' : '#74543d'
    ctx.fillRect(-7, -70, 14, 70)
    const puffs = [[-32, -84, 42], [6, -102, 50], [38, -80, 38]]
    for (const [px, py, r] of puffs) {
      ctx.fillStyle = night ? '#2c4a38' : '#7da74e'
      ctx.beginPath()
      ctx.arc(px, py, r, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawGardenGate(ctx: CanvasRenderingContext2D, x: number, y: number, night: boolean) {
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = night ? '#5f432c' : '#a97343'
    ctx.fillRect(-52, -74, 12, 74)
    ctx.fillRect(40, -74, 12, 74)
    ctx.fillRect(-66, -80, 132, 14)
    // Green noren curtain
    ctx.fillStyle = night ? '#415730' : '#7b9842'
    ctx.beginPath()
    ctx.roundRect(-34, -66, 68, 30, [0, 0, 8, 8])
    ctx.fill()
    // Tiny leaf
    this.drawLeaf(ctx, 0, -51, 8, '#eef4be', -0.4)
    ctx.restore()
  }

  private drawBench(ctx: CanvasRenderingContext2D, x: number, y: number, night: boolean) {
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = night ? '#5b422d' : '#a97445'
    ctx.fillRect(-46, -18, 92, 8)
    ctx.fillRect(-46, -6, 92, 8)
    ctx.fillRect(-40, 2, 7, 18)
    ctx.fillRect(33, 2, 7, 18)
    ctx.restore()
  }

  private drawFence(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, night: boolean) {
    ctx.save()
    ctx.fillStyle = night ? '#694e35' : '#b88551'
    ctx.fillRect(x, y - 34, width, 7)
    ctx.fillRect(x, y - 16, width, 7)
    for (let px = x; px <= x + width; px += 26) {
      ctx.beginPath()
      ctx.roundRect(px, y - 48, 12, 52, [4, 4, 0, 0])
      ctx.fill()
    }
    ctx.restore()
  }

  private drawArchedGate(ctx: CanvasRenderingContext2D, x: number, y: number, night: boolean) {
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = night ? '#705136' : '#c68d52'
    ctx.strokeStyle = night ? '#483220' : '#855830'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, -18, 46, Math.PI, 0)
    ctx.lineTo(46, 56)
    ctx.lineTo(-46, 56)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, -64)
    ctx.lineTo(0, 56)
    ctx.stroke()
    ctx.restore()
  }

  private drawParkLantern(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, night: boolean) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    ctx.fillStyle = night ? '#433224' : '#7b5434'
    ctx.fillRect(-5, 0, 10, 68)
    const glow = ctx.createRadialGradient(0, -16, 4, 0, -16, night ? 70 : 42)
    glow.addColorStop(0, `rgba(255, 224, 124, ${(night ? 0.65 : 0.35) + Math.sin(t * 2.4) * 0.06})`)
    glow.addColorStop(1, 'rgba(255, 200, 90, 0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(0, -16, night ? 70 : 42, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#ffdf86'
    ctx.beginPath()
    ctx.roundRect(-14, -34, 28, 34, 5)
    ctx.fill()
    ctx.fillStyle = '#6f4b2d'
    ctx.fillRect(-18, -38, 36, 6)
    ctx.fillRect(-16, -2, 32, 5)
    ctx.restore()
  }

  private drawBush(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, night: boolean) {
    ctx.save()
    ctx.fillStyle = night ? '#264430' : '#729f42'
    ctx.beginPath()
    ctx.arc(x - r * 0.45, y + 6, r * 0.62, 0, TAU)
    ctx.arc(x + r * 0.45, y + 8, r * 0.58, 0, TAU)
    ctx.arc(x, y - 6, r * 0.72, 0, TAU)
    ctx.fill()
    // Little white flowers
    ctx.fillStyle = night ? '#d7dfc8' : '#fff7e4'
    for (let i = 0; i < 6; i++) {
      const fx = x - r * 0.55 + ((i * 29) % Math.round(r * 1.1))
      const fy = y - r * 0.28 + ((i * 19) % Math.round(r * 0.5))
      ctx.beginPath()
      ctx.arc(fx, fy, 4.2, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawPetals(ctx: CanvasRenderingContext2D, t: number) {
    ctx.save()
    for (const p of this.petals) {
      const x = (p.x + t * p.vx + Math.sin(t * 1.1 + p.rot) * 18) % W
      const y = (p.y + t * p.vy) % 540
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(p.rot + t * p.vr)
      ctx.globalAlpha = p.alpha
      ctx.fillStyle = '#ffbfd1'
      ctx.beginPath()
      ctx.ellipse(0, 0, p.r, p.r * 0.56, 0, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  private drawCustomer(ctx: CanvasRenderingContext2D, t: number, state: CafeRenderState) {
    const p = Math.max(0, Math.min(1, state.customerPresence))
    if (p <= 0.02) return

    const c = state.customer
    const scale = 0.5 + p * 0.5
    // Path curves slightly from right-center toward center window
    const baseX = 800 + (1 - p) * 58
    const walkBob = state.customerWalking ? Math.abs(Math.sin(t * 9.5)) * 12 : Math.sin(t * 2.1) * 2.2
    const baseY = 548 - (1 - p) * 120 - walkBob

    ctx.save()
    ctx.globalAlpha = Math.min(1, p * 2.2)
    ctx.translate(baseX, baseY)
    ctx.scale(scale, scale)

    const outline = '#473021'
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    // Torso / Cardigan
    ctx.fillStyle = c.outfit
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(-88, 18)
    ctx.quadraticCurveTo(-96, -78, -52, -108)
    ctx.lineTo(52, -108)
    ctx.quadraticCurveTo(96, -78, 88, 18)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Inner collared shirt V
    ctx.fillStyle = c.shirt
    ctx.beginPath()
    ctx.moveTo(-26, -106)
    ctx.lineTo(0, -34)
    ctx.lineTo(26, -106)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Shirt buttons
    ctx.fillStyle = '#b9a88e'
    ctx.beginPath()
    ctx.arc(0, -68, 3, 0, TAU)
    ctx.arc(0, -48, 3, 0, TAU)
    ctx.fill()

    // Neck
    ctx.fillStyle = c.skin
    ctx.beginPath()
    ctx.roundRect(-18, -132, 36, 32, 10)
    ctx.fill()
    ctx.stroke()

    // Back hair for long/bob/wavy styles
    if (c.hairStyle === 'bob' || c.hairStyle === 'wavy') {
      ctx.fillStyle = c.hair
      ctx.beginPath()
      ctx.roundRect(-78, -238, 156, 134, 56)
      ctx.fill()
      ctx.stroke()
    } else if (c.hairStyle === 'bun') {
      ctx.fillStyle = c.hair
      ctx.beginPath()
      ctx.arc(0, -264, 30, 0, TAU)
      ctx.fill()
      ctx.stroke()
      if (c.accent) {
        ctx.strokeStyle = c.accent
        ctx.lineWidth = 6
        ctx.beginPath()
        ctx.arc(0, -242, 26, Math.PI * 1.15, Math.PI * 1.85)
        ctx.stroke()
        ctx.strokeStyle = outline
        ctx.lineWidth = 4
      }
    }

    // Ears
    ctx.fillStyle = c.skin
    ctx.beginPath()
    ctx.arc(-66, -184, 14, 0, TAU)
    ctx.arc(66, -184, 14, 0, TAU)
    ctx.fill()
    ctx.stroke()

    // Head
    ctx.fillStyle = c.skin
    ctx.beginPath()
    ctx.ellipse(0, -186, 66, 68, 0, 0, TAU)
    ctx.fill()
    ctx.stroke()

    // Rosy cheeks
    ctx.fillStyle = c.blush
    ctx.globalAlpha = state.customerMood === 'excited' ? 0.55 : 0.32
    ctx.beginPath()
    ctx.ellipse(-36, -164, 13, 7, 0, 0, TAU)
    ctx.ellipse(36, -164, 13, 7, 0, 0, TAU)
    ctx.fill()
    ctx.globalAlpha = Math.min(1, p * 2.2)

    // Eyes (periodic blink + mood)
    const blinking = Math.sin(t * 0.9) > 0.97 && !state.customerWalking
    const eyeY = -188
    ctx.strokeStyle = outline
    ctx.fillStyle = '#332218'
    if (state.customerMood === 'happy' || state.customerMood === 'excited') {
      // Happy crescent eyes
      ctx.lineWidth = 4.5
      for (const ex of [-25, 25]) {
        ctx.beginPath()
        ctx.arc(ex, eyeY + 4, 11, Math.PI * 1.15, Math.PI * 1.85)
        ctx.stroke()
      }
    } else if (blinking) {
      ctx.lineWidth = 4
      for (const ex of [-25, 25]) {
        ctx.beginPath()
        ctx.moveTo(ex - 10, eyeY)
        ctx.lineTo(ex + 10, eyeY)
        ctx.stroke()
      }
    } else {
      const lookY = state.customerMood === 'curious' ? 3 : 0
      for (const ex of [-25, 25]) {
        ctx.beginPath()
        ctx.ellipse(ex, eyeY + lookY, 8.5, 10.5, 0, 0, TAU)
        ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(ex - 3, eyeY - 3 + lookY, 3.2, 0, TAU)
        ctx.fill()
        ctx.fillStyle = '#332218'
      }
    }

    // Eyebrows
    ctx.strokeStyle = c.hairStyle === 'grandpa' ? '#959ba3' : outline
    ctx.lineWidth = 4
    if (state.customerMood === 'worried' || state.customerMood === 'disappointed') {
      ctx.beginPath()
      ctx.moveTo(-36, -206); ctx.lineTo(-16, -212)
      ctx.moveTo(36, -206); ctx.lineTo(16, -212)
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.arc(-25, -206, 12, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(25, -206, 12, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
    }

    // Optional round glasses
    if (c.glasses) {
      ctx.strokeStyle = '#6c5238'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(-25, eyeY, 16, 0, TAU)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(25, eyeY, 16, 0, TAU)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-9, eyeY)
      ctx.lineTo(9, eyeY)
      ctx.stroke()
    }

    // Small warm nose
    ctx.strokeStyle = '#a87454'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, -172, 4, 0.2, Math.PI - 0.2)
    ctx.stroke()

    // Mouth by mood
    ctx.strokeStyle = outline
    ctx.lineWidth = 3.8
    if (state.customerMood === 'excited') {
      ctx.fillStyle = '#d46b6b'
      ctx.beginPath()
      ctx.arc(0, -154, 14, 0, Math.PI)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    } else if (state.customerMood === 'worried' || state.customerMood === 'disappointed') {
      ctx.beginPath()
      ctx.arc(0, -142, 12, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.arc(0, -158, 13, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
    }

    // Front Hair
    ctx.fillStyle = c.hair
    ctx.strokeStyle = outline
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(-68, -195)
    ctx.bezierCurveTo(-76, -245, -30, -264, 4, -262)
    ctx.bezierCurveTo(46, -262, 76, -238, 68, -195)
    ctx.bezierCurveTo(54, -220, 26, -228, -4, -222)
    ctx.bezierCurveTo(-30, -226, -54, -218, -68, -195)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    if (c.hairStyle === 'beret' && c.accent) {
      ctx.fillStyle = c.accent
      ctx.beginPath()
      ctx.ellipse(-6, -252, 62, 22, -0.14, 0, TAU)
      ctx.fill()
      ctx.stroke()
    }

    // Mood emote icons beside head
    if (state.customerMood === 'excited' || state.customerMood === 'happy') {
      const bob = Math.sin(t * 4) * 5
      this.drawSparkle(ctx, 88, -226 + bob, 14, '#ffe066')
      if (state.customerMood === 'excited') {
        this.drawSparkle(ctx, -88, -210 - bob, 11, '#ff9ebb')
      }
    } else if (state.customerMood === 'worried' || state.customerMood === 'disappointed') {
      // Sweat drop
      ctx.fillStyle = '#9dd9f3'
      ctx.strokeStyle = '#5386a6'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(78, -226)
      ctx.quadraticCurveTo(90, -206, 78, -198)
      ctx.quadraticCurveTo(66, -206, 78, -226)
      ctx.fill()
      ctx.stroke()
    }

    ctx.restore()
  }

  private drawWindowFrame(ctx: CanvasRenderingContext2D, t: number, night: boolean) {
    // Left and right wooden walls
    const wallGradL = ctx.createLinearGradient(0, 0, 265, 0)
    wallGradL.addColorStop(0, night ? '#5f3b21' : '#b77941')
    wallGradL.addColorStop(1, night ? '#7b4e2b' : '#cf9052')
    ctx.fillStyle = wallGradL
    ctx.fillRect(0, 0, 255, 560)

    const wallGradR = ctx.createLinearGradient(1345, 0, 1600, 0)
    wallGradR.addColorStop(0, night ? '#7b4e2b' : '#cf9052')
    wallGradR.addColorStop(1, night ? '#5f3b21' : '#b77941')
    ctx.fillStyle = wallGradR
    ctx.fillRect(1345, 0, 255, 560)

    // Vertical wood plank lines on side walls
    ctx.strokeStyle = 'rgba(72, 42, 20, 0.22)'
    ctx.lineWidth = 2
    for (const x of [62, 128, 194, 1406, 1472, 1538]) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 560); ctx.stroke()
    }

    // Inner cedar window posts
    ctx.fillStyle = night ? '#6e4526' : '#c08144'
    ctx.fillRect(236, 72, 34, 488)
    ctx.fillRect(1330, 72, 34, 488)
    // Top beam
    ctx.fillRect(0, 0, W, 86)

    // Window sill ledge behind counter
    ctx.fillStyle = night ? '#7d522f' : '#d69959'
    ctx.fillRect(236, 530, 1128, 26)
    ctx.fillStyle = 'rgba(72, 42, 20, 0.25)'
    ctx.fillRect(236, 552, 1128, 6)

    // Center green fabric valance with glowing leaf
    ctx.fillStyle = night ? '#485d2d' : '#7b9540'
    ctx.beginPath()
    ctx.roundRect(510, 82, 580, 108, [0, 0, 22, 22])
    ctx.fill()
    // Glowing leaf emblem
    ctx.save()
    ctx.shadowColor = '#e8ff9c'
    ctx.shadowBlur = 18
    ctx.strokeStyle = '#f5f8c8'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(778, 160)
    ctx.bezierCurveTo(770, 126, 804, 110, 834, 114)
    ctx.bezierCurveTo(830, 148, 804, 164, 778, 160)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(774, 164)
    ctx.quadraticCurveTo(800, 142, 822, 126)
    ctx.stroke()
    ctx.restore()

    // Scalloped olive-green awning along the top
    const scallopCount = 14
    const sw = W / scallopCount
    for (let i = 0; i < scallopCount; i++) {
      const sx = i * sw
      const grad = ctx.createLinearGradient(sx, 0, sx, 110)
      grad.addColorStop(0, night ? '#4a5f2d' : '#7f9840')
      grad.addColorStop(1, night ? '#3a4b22' : '#657d31')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.moveTo(sx, 0)
      ctx.lineTo(sx + sw, 0)
      ctx.lineTo(sx + sw, 82)
      ctx.arc(sx + sw * 0.5, 82, sw * 0.5, 0, Math.PI)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(42, 56, 20, 0.3)'
      ctx.lineWidth = 2
      ctx.stroke()
    }

    // Hanging amber lanterns on left & right posts
    this.drawHangingLantern(ctx, 304, 122, t, night)
    this.drawHangingLantern(ctx, 1296, 122, t + 1.1, night)

    // Hanging wooden "Open" sign on right post
    this.drawOpenSign(ctx, 1345, 250, t, night)
  }

  private drawHangingLantern(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, night: boolean) {
    const sway = Math.sin(t * 1.3) * 0.035
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(sway)

    // Cord
    ctx.strokeStyle = '#5a3b22'
    ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, 12); ctx.stroke()

    // Warm halo
    const glow = ctx.createRadialGradient(0, 56, 8, 0, 56, night ? 150 : 95)
    glow.addColorStop(0, night ? 'rgba(255, 214, 108, 0.65)' : 'rgba(255, 224, 125, 0.35)')
    glow.addColorStop(1, 'rgba(255, 190, 75, 0)')
    ctx.fillStyle = glow
    ctx.beginPath(); ctx.arc(0, 56, night ? 150 : 95, 0, TAU); ctx.fill()

    // Lantern glass body
    const body = ctx.createLinearGradient(-24, 24, 24, 88)
    body.addColorStop(0, '#fff4b8')
    body.addColorStop(0.6, '#ffcb5c')
    body.addColorStop(1, '#e69b34')
    ctx.fillStyle = body
    ctx.beginPath(); ctx.roundRect(-24, 22, 48, 66, 8); ctx.fill()

    // Wooden frame
    ctx.strokeStyle = '#6f4726'
    ctx.lineWidth = 4
    ctx.strokeRect(-24, 22, 48, 66)
    ctx.fillStyle = '#6f4726'
    ctx.beginPath(); ctx.roundRect(-30, 14, 60, 11, 4); ctx.fill()
    ctx.beginPath(); ctx.roundRect(-28, 86, 56, 10, 4); ctx.fill()
    ctx.restore()
  }

  private drawOpenSign(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, night: boolean) {
    const sway = Math.sin(t * 1.1 + 0.5) * 0.025
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(sway)
    // Nail & rope
    ctx.strokeStyle = '#734d2c'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.moveTo(0, -42)
    ctx.lineTo(-56, 8)
    ctx.moveTo(0, -42)
    ctx.lineTo(56, 8)
    ctx.stroke()
    ctx.fillStyle = '#996a3d'
    ctx.beginPath(); ctx.arc(0, -42, 6, 0, TAU); ctx.fill()

    // Wooden board
    ctx.fillStyle = night ? '#5d3d23' : '#8d5b34'
    ctx.strokeStyle = '#53331b'
    ctx.lineWidth = 4
    ctx.beginPath(); ctx.roundRect(-78, 6, 156, 86, 12); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = '#d3a56e'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.roundRect(-68, 15, 136, 68, 8); ctx.stroke()

    // "Open" text
    ctx.fillStyle = '#fff5dc'
    ctx.font = 'italic 700 44px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('Open', 0, 48)
    this.drawLeaf(ctx, 42, 68, 9, '#b5d66b', -0.5)
    ctx.restore()
  }

  private drawCounterTop(ctx: CanvasRenderingContext2D, t: number, night: boolean) {
    // Main warm oak counter surface
    const topGrad = ctx.createLinearGradient(0, 550, 0, 710)
    if (night) {
      topGrad.addColorStop(0, '#9b6a3e')
      topGrad.addColorStop(1, '#7c512c')
    } else {
      topGrad.addColorStop(0, '#e8b674')
      topGrad.addColorStop(0.55, '#dfa45c')
      topGrad.addColorStop(1, '#cc8d47')
    }
    ctx.fillStyle = topGrad
    ctx.fillRect(0, 550, W, 162)

    // Soft wood grain streaks
    ctx.save()
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 240, 200, 0.14)' : 'rgba(110, 65, 28, 0.14)'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      const gy = 562 + i * 11
      ctx.moveTo(0, gy)
      ctx.bezierCurveTo(450, gy - 4, 1100, gy + 5, W, gy - 2)
      ctx.stroke()
    }
    ctx.restore()

    // Dappled sunlight pools on counter during daytime
    if (!night) {
      ctx.save()
      const shimmer = 0.14 + Math.sin(t * 0.7) * 0.025
      ctx.fillStyle = `rgba(255, 248, 205, ${shimmer.toFixed(3)})`
      ctx.beginPath()
      ctx.ellipse(420, 650, 210, 42, -0.08, 0, TAU)
      ctx.ellipse(1060, 640, 240, 48, 0.06, 0, TAU)
      ctx.fill()
      ctx.restore()
    }

    // Counter front lip + vertical paneled timber front
    ctx.fillStyle = night ? '#613c20' : '#a86f38'
    ctx.fillRect(0, 710, W, 16)
    const frontGrad = ctx.createLinearGradient(0, 726, 0, H)
    frontGrad.addColorStop(0, night ? '#59361d' : '#9c6430')
    frontGrad.addColorStop(1, night ? '#3c2312' : '#7a4b21')
    ctx.fillStyle = frontGrad
    ctx.fillRect(0, 726, W, H - 726)

    // Vertical panel slats on counter front
    ctx.strokeStyle = 'rgba(56, 30, 12, 0.28)'
    ctx.lineWidth = 2.5
    for (let x = 40; x < W; x += 66) {
      ctx.beginPath(); ctx.moveTo(x, 726); ctx.lineTo(x, H); ctx.stroke()
    }
  }

  private drawSideProps(ctx: CanvasRenderingContext2D, t: number, recipe: Recipe) {
    // Left cherry blossom vase
    this.drawBlossomVase(ctx, 84, 622, 1)
    // Cute Maneki-Neko lucky cat on small wooden stand (left)
    this.drawManekiNeko(ctx, 198, 560, t)

    // Left Wooden Ingredient Tray (matcha mound, steaming glass kettle, sugar jar)
    ctx.save()
    ctx.fillStyle = '#a56e39'
    ctx.strokeStyle = '#6d4421'
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.roundRect(272, 578, 276, 82, 12); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#bc8248'
    ctx.beginPath(); ctx.roundRect(280, 584, 260, 68, 8); ctx.fill()

    // Matcha powder mound dish
    ctx.fillStyle = '#8b9367'
    ctx.beginPath(); ctx.ellipse(340, 626, 42, 16, 0, 0, TAU); ctx.fill()
    ctx.fillStyle = '#87ab38'
    ctx.beginPath()
    ctx.moveTo(306, 622)
    ctx.quadraticCurveTo(340, 580, 374, 622)
    ctx.closePath()
    ctx.fill()

    // Glass kettle with warm water
    ctx.fillStyle = 'rgba(255, 250, 240, 0.45)'
    ctx.strokeStyle = '#6c5848'
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.roundRect(410, 540, 92, 92, 24); ctx.fill(); ctx.stroke()
    ctx.fillStyle = 'rgba(218, 240, 245, 0.65)'
    ctx.beginPath(); ctx.roundRect(415, 580, 82, 48, 18); ctx.fill()
    ctx.fillStyle = '#4e423b'
    ctx.beginPath(); ctx.roundRect(430, 528, 52, 16, 6); ctx.fill()

    // Recipe-specific accent jar (sugar cubes / honey / berries)
    ctx.fillStyle = 'rgba(255, 252, 244, 0.55)'
    ctx.strokeStyle = '#7b634b'
    ctx.beginPath(); ctx.roundRect(560, 566, 56, 74, 12); ctx.fill(); ctx.stroke()
    if (recipe.id === 'honey-iced-matcha') {
      ctx.fillStyle = '#e8a832'
      ctx.beginPath(); ctx.roundRect(565, 592, 46, 44, 8); ctx.fill()
    } else if (recipe.id === 'strawberry-iced-matcha') {
      ctx.fillStyle = '#d94848'
      for (const [bx, by] of [[578, 622], [596, 624], [587, 608]]) {
        ctx.beginPath(); ctx.arc(bx, by, 9, 0, TAU); ctx.fill()
      }
    } else if (recipe.id === 'blueberry-cream-matcha') {
      ctx.fillStyle = '#4c5fa3'
      for (const [bx, by] of [[578, 624], [596, 624], [587, 611], [576, 610]]) {
        ctx.beginPath(); ctx.arc(bx, by, 7, 0, TAU); ctx.fill()
      }
    } else {
      ctx.fillStyle = '#fff8ea'
      for (const [bx, by] of [[574, 622], [590, 624], [582, 608]]) {
        ctx.fillRect(bx, by, 12, 12)
      }
    }
    ctx.restore()

    // Right side props: whisk holder, cream pitcher, stacked cup rack, blossom vase
    ctx.save()
    // Whisk holder
    ctx.fillStyle = '#f2e8d4'
    ctx.strokeStyle = '#7e664b'
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.roundRect(1118, 574, 52, 68, 14); ctx.fill(); ctx.stroke()
    // Cream pitcher
    ctx.beginPath(); ctx.roundRect(1192, 576, 62, 74, 14); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.arc(1258, 610, 14, -1.2, 1.2); ctx.stroke()
    // Cup shelf
    ctx.fillStyle = '#a8713c'
    ctx.fillRect(1284, 600, 114, 10)
    ctx.fillRect(1284, 646, 114, 10)
    ctx.fillStyle = '#dce0c6'
    ctx.beginPath(); ctx.roundRect(1296, 566, 42, 34, 8); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#9aa87b'
    ctx.beginPath(); ctx.roundRect(1344, 558, 44, 42, 8); ctx.fill(); ctx.stroke()
    ctx.restore()

    this.drawBlossomVase(ctx, 1495, 628, 0.85)
  }

  private drawBlossomVase(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    // Stems
    ctx.strokeStyle = '#6c4932'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, -40); ctx.lineTo(-26, -110)
    ctx.moveTo(0, -40); ctx.lineTo(18, -118)
    ctx.moveTo(0, -40); ctx.lineTo(38, -86)
    ctx.stroke()
    // Pink blossoms
    for (const [fx, fy, r] of [[-28, -112, 16], [18, -120, 18], [38, -88, 15], [-4, -84, 14]]) {
      ctx.fillStyle = '#ffb8cb'
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU
        ctx.beginPath()
        ctx.arc(fx + Math.cos(a) * r * 0.55, fy + Math.sin(a) * r * 0.55, r * 0.45, 0, TAU)
        ctx.fill()
      }
      ctx.fillStyle = '#ffe285'
      ctx.beginPath(); ctx.arc(fx, fy, r * 0.28, 0, TAU); ctx.fill()
    }
    // Ceramic vase
    ctx.fillStyle = '#f2e8d4'
    ctx.strokeStyle = '#7e664b'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(0, 0, 34, 40, 0, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  private drawManekiNeko(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
    ctx.save()
    ctx.translate(x, y)
    // Stand
    ctx.fillStyle = '#b47a42'
    ctx.fillRect(-52, 24, 104, 14)
    ctx.fillRect(-42, 38, 12, 24)
    ctx.fillRect(30, 38, 12, 24)
    // Cat body
    ctx.fillStyle = '#fff6e8'
    ctx.strokeStyle = '#6b4a33'
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.roundRect(-34, -40, 68, 66, 26); ctx.fill(); ctx.stroke()
    // Ears
    ctx.beginPath(); ctx.moveTo(-26, -34); ctx.lineTo(-32, -62); ctx.lineTo(-8, -42); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(26, -34); ctx.lineTo(32, -62); ctx.lineTo(8, -42); ctx.closePath(); ctx.fill(); ctx.stroke()
    // Beckoning paw
    const wave = Math.sin(t * 2.8) * 6
    ctx.beginPath(); ctx.ellipse(28, -22 + wave, 11, 18, 0.2, 0, TAU); ctx.fill(); ctx.stroke()
    // Collar & gold bell
    ctx.strokeStyle = '#d45147'; ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(-24, -4); ctx.lineTo(24, -4); ctx.stroke()
    ctx.fillStyle = '#f4c542'
    ctx.beginPath(); ctx.arc(0, 2, 7, 0, TAU); ctx.fill()
    // Face
    ctx.fillStyle = '#4a3222'
    ctx.beginPath(); ctx.arc(-11, -24, 3, 0, TAU); ctx.arc(11, -24, 3, 0, TAU); ctx.fill()
    ctx.restore()
  }

  private drawPrepStation(ctx: CanvasRenderingContext2D, t: number, now: number, state: CafeRenderState) {
    // Center wooden + sage prep mat
    ctx.save()
    ctx.fillStyle = '#b57b42'
    ctx.strokeStyle = '#6d4421'
    ctx.lineWidth = 3.5
    ctx.beginPath(); ctx.roundRect(634, 578, 434, 102, 14); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#9cab80'
    ctx.beginPath(); ctx.roundRect(646, 588, 410, 82, 9); ctx.fill()

    // Resting matcha tin on right of mat
    const tinX = 1006
    const tinY = 588
    ctx.fillStyle = '#738849'
    ctx.strokeStyle = '#47562b'
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.roundRect(tinX - 28, tinY - 26, 56, 74, 10); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#8fa45e'
    ctx.beginPath(); ctx.ellipse(tinX, tinY - 26, 28, 9, 0, 0, TAU); ctx.fill(); ctx.stroke()
    this.drawLeaf(ctx, tinX, tinY + 12, 10, '#e8f0c0', -0.4)

    // Resting bamboo whisk when not actively whisking
    const isWhisking = state.activeStepVisual === 'whisk' || state.activeStepVisual === 'foam'
    if (!isWhisking) {
      this.drawChasenWhisk(ctx, 938, 608, 0, 0.85)
    }

    // Active drink vessel (slides slightly up toward customer on serve)
    const cx = 810
    const cy = 626 - state.serveSlide * 54
    const pulse = Math.max(0, 1 - (now - state.lastPulseAt) / 260)

    if (state.recipe.vessel === 'bowl') {
      this.drawMatchaBowl(ctx, cx, cy, t, state, pulse)
    } else {
      this.drawIcedGlass(ctx, cx, cy, t, state, pulse)
    }

    // Active tool animation overlaid on vessel
    this.drawActiveTool(ctx, cx, cy, t, state, pulse)
    ctx.restore()
  }

  private drawMatchaBowl(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, state: CafeRenderState, pulse: number) {
    const done = state.completedSteps
    const prog = state.actionProgress
    const active = state.activeStepVisual

    // Soft shadow under bowl
    ctx.fillStyle = 'rgba(56, 36, 18, 0.25)'
    ctx.beginPath(); ctx.ellipse(cx, cy + 36, 76, 16, 0, 0, TAU); ctx.fill()

    // Ceramic chawan body
    const bodyGrad = ctx.createLinearGradient(cx - 72, cy - 26, cx + 72, cy + 34)
    bodyGrad.addColorStop(0, '#a6ad82')
    bodyGrad.addColorStop(0.55, '#7e8962')
    bodyGrad.addColorStop(1, '#5d6847')
    ctx.fillStyle = bodyGrad
    ctx.strokeStyle = '#474f35'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.moveTo(cx - 72, cy - 26)
    ctx.bezierCurveTo(cx - 68, cy + 34, cx + 68, cy + 34, cx + 72, cy - 26)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Embossed leaf crest rotates during alignBowl
    const crestOffset = Math.sin(state.bowlAngle) * 34
    if (Math.cos(state.bowlAngle) > -0.2) {
      this.drawLeaf(ctx, cx + crestOffset, cy + 8, 9, '#d6dfb2', -0.45)
    }

    // Inner rim
    ctx.fillStyle = '#c2c7a4'
    ctx.beginPath(); ctx.ellipse(cx, cy - 26, 72, 22, 0, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#5c6244'
    ctx.beginPath(); ctx.ellipse(cx, cy - 25, 62, 16, 0, 0, TAU); ctx.fill()

    // Contents progress:
    // Step 0: sift -> green powder mound
    const hasPowder = done >= 1 || active === 'sift'
    const hasWater = done >= 2 || active === 'hotWater'
    const hasWhisk = done >= 3 || active === 'whisk'
    const hasFoam = done >= 4 || active === 'foam'

    if (hasPowder && !hasWater) {
      const mound = done >= 1 ? 1 : prog
      ctx.fillStyle = '#8cb637'
      ctx.beginPath()
      ctx.ellipse(cx, cy - 22, 34 * (0.3 + mound * 0.7), 10 * (0.3 + mound * 0.7), 0, 0, TAU)
      ctx.fill()
    }

    if (hasWater) {
      const fill = done >= 2 ? 1 : Math.max(0.25, prog)
      const liqColor = hasFoam ? '#92bf44' : hasWhisk ? '#78a436' : '#658a2d'
      ctx.fillStyle = liqColor
      ctx.beginPath()
      ctx.ellipse(cx, cy - 24, 58 * (0.7 + fill * 0.3), 14 * (0.7 + fill * 0.3), 0, 0, TAU)
      ctx.fill()

      // Microfoam highlight & swirl bubbles
      if (hasWhisk || hasFoam) {
        const foamAmt = hasFoam ? (done >= 4 ? 1 : prog) : 0.45
        ctx.fillStyle = `rgba(218, 240, 152, ${(0.35 + foamAmt * 0.45).toFixed(2)})`
        ctx.beginPath()
        ctx.ellipse(cx, cy - 25, 50 * foamAmt, 11 * foamAmt, 0, 0, TAU)
        ctx.fill()
        // Tiny foam bubbles
        ctx.fillStyle = 'rgba(246, 255, 214, 0.7)'
        for (let i = 0; i < 10; i++) {
          const a = t * (isActivePulse(pulse) ? 4 : 1.2) + i * 0.65
          const rx = Math.cos(a) * (12 + (i % 3) * 11) * foamAmt
          const ry = Math.sin(a) * (3 + (i % 2) * 3.5) * foamAmt
          ctx.beginPath(); ctx.arc(cx + rx, cy - 25 + ry, 2.2, 0, TAU); ctx.fill()
        }
      }

      // Gentle steam wisps
      this.drawSteam(ctx, cx, cy - 42, t)
    }
  }

  private drawIcedGlass(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, state: CafeRenderState, pulse: number) {
    const done = state.completedSteps
    const prog = state.actionProgress
    const active = state.activeStepVisual
    const r = state.recipe

    // Soft shadow
    ctx.fillStyle = 'rgba(56, 36, 18, 0.24)'
    ctx.beginPath(); ctx.ellipse(cx, cy + 40, 56, 13, 0, 0, TAU); ctx.fill()

    const topY = cy - 92
    const botY = cy + 34
    const topW = 48
    const botW = 38

    // Helper for clipped liquid layers inside glass
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx - topW + 4, topY + 6)
    ctx.lineTo(cx - botW + 4, botY - 4)
    ctx.quadraticCurveTo(cx, botY + 6, cx + botW - 4, botY - 4)
    ctx.lineTo(cx + topW - 4, topY + 6)
    ctx.closePath()
    ctx.clip()

    // Base layer (honey / strawberry / blueberry)
    const hasBase = done >= 1 || active === 'dissolveHoney' || active === 'strawberryBase' || active === 'mashStrawberry' || active === 'mashBlueberry'
    if (hasBase) {
      const h = (done >= 2 ? 1 : Math.max(0.25, prog)) * 34
      ctx.fillStyle = r.baseColor
      ctx.fillRect(cx - topW, botY - h, topW * 2, h + 10)
    }

    // Milk / Cream layer
    const milkStepIdx = r.steps.findIndex(s => s.visual === 'addMilk')
    const hasMilk = (milkStepIdx >= 0 && done > milkStepIdx) || active === 'addMilk'
    if (hasMilk) {
      const mf = (milkStepIdx >= 0 && done > milkStepIdx) ? 1 : prog
      const h = mf * 68
      ctx.fillStyle = r.layerColor || '#fff5e0'
      ctx.fillRect(cx - topW, botY - 24 - h, topW * 2, h + 10)
    }

    // Ice cubes
    const iceStepIdx = r.steps.findIndex(s => s.visual === 'addIce')
    const hasIce = (iceStepIdx >= 0 && done > iceStepIdx) || active === 'addIce'
    if (hasIce) {
      const count = (iceStepIdx >= 0 && done > iceStepIdx) ? 4 : Math.max(1, Math.ceil(prog * 4))
      const cubes = [[-16, -24, 0.2], [14, -20, -0.18], [-4, -46, 0.12], [16, -48, -0.25]]
      for (let i = 0; i < count; i++) {
        const [ix, iy, rot] = cubes[i]
        ctx.save()
        ctx.translate(cx + ix, cy + iy + Math.sin(t * 2 + i) * 1.5)
        ctx.rotate(rot)
        ctx.fillStyle = 'rgba(225, 248, 255, 0.72)'
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.roundRect(-12, -12, 24, 24, 5); ctx.fill(); ctx.stroke()
        ctx.restore()
      }
    }

    // Top Matcha float layer
    const pourStepIdx = r.steps.findIndex(s => s.visual === 'pourMatcha')
    const hasMatcha = (pourStepIdx >= 0 && done > pourStepIdx) || active === 'pourMatcha'
    if (hasMatcha) {
      const pf = (pourStepIdx >= 0 && done > pourStepIdx) ? 1 : prog
      const h = pf * 42
      const mGrad = ctx.createLinearGradient(cx, topY + 8, cx, topY + 8 + h + 18)
      mGrad.addColorStop(0, '#85b339')
      mGrad.addColorStop(0.75, '#68932d')
      mGrad.addColorStop(1, 'rgba(104, 147, 45, 0.15)')
      ctx.fillStyle = mGrad
      ctx.fillRect(cx - topW, topY + 12, topW * 2, h + 14)
    }
    ctx.restore()

    // Crystal glass silhouette & specular reflection
    ctx.strokeStyle = 'rgba(98, 86, 72, 0.7)'
    ctx.lineWidth = 3.2
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
    ctx.beginPath()
    ctx.moveTo(cx - topW, topY)
    ctx.lineTo(cx - botW, botY)
    ctx.quadraticCurveTo(cx, botY + 10, cx + botW, botY)
    ctx.lineTo(cx + topW, topY)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Rim ellipse
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.ellipse(cx, topY, topW, 9, 0, 0, TAU); ctx.stroke()

    // Vertical glass highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(cx - topW + 12, topY + 14)
    ctx.lineTo(cx - botW + 10, botY - 12)
    ctx.stroke()

    // Finished sparkle
    if (done >= r.steps.length - 1 || pulse > 0.2) {
      this.drawSparkle(ctx, cx + 44, topY + 8, 10, '#fff4b0')
    }
  }

  private drawActiveTool(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, state: CafeRenderState, pulse: number) {
    const v = state.activeStepVisual
    if (!v) return

    if (v === 'sift') {
      const shake = Math.sin(t * 36) * (4 + pulse * 10)
      ctx.save()
      ctx.translate(cx + shake, cy - 84)
      ctx.strokeStyle = '#735a3d'; ctx.lineWidth = 4
      ctx.beginPath(); ctx.moveTo(36, 0); ctx.lineTo(104, -12); ctx.stroke()
      ctx.fillStyle = '#c4c7b4'
      ctx.beginPath(); ctx.ellipse(0, 0, 42, 14, 0, 0, TAU); ctx.fill(); ctx.stroke()
      // Falling green powder specks
      ctx.fillStyle = '#97c43c'
      for (let i = 0; i < 12; i++) {
        const px = ((i * 19) % 52) - 26
        const py = 14 + ((t * 140 + i * 17) % 52)
        ctx.beginPath(); ctx.arc(px, py, 2.2, 0, TAU); ctx.fill()
      }
      ctx.restore()
    } else if (v === 'hotWater') {
      ctx.save()
      ctx.translate(cx + 96, cy - 110)
      ctx.rotate(-0.42 - state.actionProgress * 0.18)
      ctx.fillStyle = '#6c5a4a'; ctx.strokeStyle = '#42352c'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.roundRect(-34, -28, 68, 56, 18); ctx.fill(); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(-66, -24); ctx.lineTo(-60, -10); ctx.lineTo(-34, 8); ctx.fill(); ctx.stroke()
      ctx.restore()
      // Pouring water stream
      ctx.strokeStyle = 'rgba(232, 248, 255, 0.85)'
      ctx.lineWidth = 7
      ctx.beginPath()
      ctx.moveTo(cx + 38, cy - 102)
      ctx.quadraticCurveTo(cx + 12, cy - 68, cx + 4, cy - 26)
      ctx.stroke()
    } else if (v === 'whisk' || v === 'foam') {
      const wx = cx + state.cursorX * 26 + Math.sin(t * 22) * (6 + state.actionProgress * 10)
      const wy = cy - 42 + state.cursorY * 8 + Math.cos(t * 18) * 3
      this.drawChasenWhisk(ctx, wx, wy, Math.sin(t * 14) * 0.14, 0.95)
    } else if (v === 'dissolveHoney') {
      const hx = cx + Math.sin(t * 10) * 14
      ctx.save()
      ctx.translate(hx, cy - 84)
      ctx.rotate(0.25)
      ctx.strokeStyle = '#a46c36'; ctx.lineWidth = 6
      ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(0, 14); ctx.stroke()
      ctx.fillStyle = '#d69748'
      ctx.beginPath(); ctx.ellipse(0, 16, 14, 18, 0, 0, TAU); ctx.fill()
      // Golden drip
      ctx.strokeStyle = '#f2b632'; ctx.lineWidth = 5
      ctx.beginPath(); ctx.moveTo(0, 32); ctx.lineTo(0, 74); ctx.stroke()
      ctx.restore()
    } else if (v === 'mashStrawberry' || v === 'mashBlueberry') {
      const press = pulse * 14 + Math.abs(Math.sin(t * 12)) * 8
      ctx.save()
      ctx.translate(cx + 10, cy - 72 + press)
      ctx.rotate(0.28)
      ctx.fillStyle = '#b9834b'; ctx.strokeStyle = '#6f4824'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.roundRect(-10, -56, 20, 86, 10); ctx.fill(); ctx.stroke()
      ctx.restore()
    } else if (v === 'addMilk') {
      ctx.save()
      ctx.translate(cx + 88, cy - 128)
      ctx.rotate(-0.52)
      ctx.fillStyle = '#fff5e4'; ctx.strokeStyle = '#7e664b'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.roundRect(-24, -30, 48, 60, 12); ctx.fill(); ctx.stroke()
      ctx.restore()
      ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 8
      ctx.beginPath()
      ctx.moveTo(cx + 56, cy - 118)
      ctx.quadraticCurveTo(cx + 16, cy - 90, cx + 6, cy - 42)
      ctx.stroke()
    } else if (v === 'addIce') {
      // Falling translucent cube
      const dropY = cy - 155 + ((t * 180) % 90)
      ctx.save()
      ctx.translate(cx + Math.sin(t * 6) * 14, dropY)
      ctx.rotate(t * 2)
      ctx.fillStyle = 'rgba(225, 248, 255, 0.85)'
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.roundRect(-13, -13, 26, 26, 5); ctx.fill(); ctx.stroke()
      ctx.restore()
    } else if (v === 'pourMatcha') {
      ctx.save()
      ctx.translate(cx + 88, cy - 134)
      ctx.rotate(-0.55)
      ctx.fillStyle = '#7e8962'; ctx.strokeStyle = '#474f35'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.ellipse(0, 0, 34, 22, 0, 0, TAU); ctx.fill(); ctx.stroke()
      ctx.restore()
      ctx.strokeStyle = '#7ea838'; ctx.lineWidth = 9
      ctx.beginPath()
      ctx.moveTo(cx + 54, cy - 118)
      ctx.quadraticCurveTo(cx + 14, cy - 88, cx + 2, cy - 58)
      ctx.stroke()
    } else if (v === 'serve') {
      const s = 12 + Math.sin(t * 5) * 3
      this.drawSparkle(ctx, cx - 72, cy - 72, s, '#ffe47a')
      this.drawSparkle(ctx, cx + 76, cy - 58, s * 0.85, '#c7f57a')
    }
  }

  private drawChasenWhisk(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.scale(s, s)
    // Bamboo handle
    ctx.fillStyle = '#e5bc69'
    ctx.strokeStyle = '#8b6226'
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.roundRect(-12, -56, 24, 34, 6); ctx.fill(); ctx.stroke()
    // Whisk tines
    ctx.fillStyle = '#f3d485'
    ctx.beginPath()
    ctx.moveTo(-12, -22)
    ctx.quadraticCurveTo(-24, 8, -16, 24)
    ctx.lineTo(16, 24)
    ctx.quadraticCurveTo(24, 8, 12, -22)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#b4873a'
    ctx.lineWidth = 1.6
    for (let i = -10; i <= 10; i += 5) {
      ctx.beginPath(); ctx.moveTo(i * 0.7, -20); ctx.lineTo(i * 1.2, 22); ctx.stroke()
    }
    ctx.restore()
  }

  private drawSteam(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 252, 240, 0.55)'
    ctx.lineWidth = 3.5
    ctx.lineCap = 'round'
    for (let i = -1; i <= 1; i++) {
      const sx = x + i * 20
      const phase = (t * 0.7 + i * 0.4) % 1
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.65
      ctx.beginPath()
      ctx.moveTo(sx, y - phase * 18)
      ctx.bezierCurveTo(sx - 10, y - 22 - phase * 26, sx + 10, y - 42 - phase * 26, sx, y - 62 - phase * 28)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawForegroundTowel(ctx: CanvasRenderingContext2D) {
    ctx.save()
    ctx.translate(1245, 678)
    ctx.fillStyle = '#f2e8d2'
    ctx.strokeStyle = '#9c8364'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(148, 0)
    ctx.quadraticCurveTo(158, 16, 152, 134)
    ctx.lineTo(-4, 132)
    ctx.quadraticCurveTo(-10, 16, 0, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Sage stripe & leaf motif
    ctx.fillStyle = '#b8c494'
    ctx.fillRect(0, 106, 152, 11)
    this.drawLeaf(ctx, 74, 58, 22, '#b0bf89', -0.35)
    ctx.restore()
  }

  private drawBurstFeedback(ctx: CanvasRenderingContext2D, now: number, state: CafeRenderState) {
    if (!state.burstText) return
    const age = (now - state.burstAt) / 1100
    if (age >= 1) return
    ctx.save()
    const y = 468 - age * 54
    const alpha = age < 0.2 ? age / 0.2 : 1 - (age - 0.2) / 0.8
    ctx.globalAlpha = Math.max(0, alpha)
    ctx.font = '800 44px ui-rounded, "Nunito", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 8
    ctx.strokeStyle = '#4a301e'
    ctx.strokeText(state.burstText, 810, y)
    ctx.fillStyle = state.burstColor
    ctx.fillText(state.burstText, 810, y)
    ctx.restore()
  }

  private drawLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, angle: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, size)
    ctx.bezierCurveTo(-size, 0, -size, -size, 0, -size)
    ctx.bezierCurveTo(size, -size, size, 0, 0, size)
    ctx.fill()
    ctx.restore()
  }

  private drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
    ctx.save()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(x, y - r)
    ctx.quadraticCurveTo(x + r * 0.2, y - r * 0.2, x + r, y)
    ctx.quadraticCurveTo(x + r * 0.2, y + r * 0.2, x, y + r)
    ctx.quadraticCurveTo(x - r * 0.2, y + r * 0.2, x - r, y)
    ctx.quadraticCurveTo(x - r * 0.2, y - r * 0.2, x, y - r)
    ctx.fill()
    ctx.restore()
  }
}

function isActivePulse(pulse: number) {
  return pulse > 0.1
}
