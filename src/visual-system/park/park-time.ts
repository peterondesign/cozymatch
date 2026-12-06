import * as THREE from 'three'

export interface ParkTimeState {
  /** Continuous hour in [0, 24). */
  hour: number
  phaseLabel: string
  skyTop: THREE.Color
  skyHorizon: THREE.Color
  skyBottom: THREE.Color
  fogColor: THREE.Color
  sunPos: [number, number, number]
  sunColor: THREE.Color
  sunIntensity: number
  moonPos: [number, number, number]
  moonIntensity: number
  hemiSky: THREE.Color
  hemiGround: THREE.Color
  hemiIntensity: number
  waterDeep: THREE.Color
  waterShallow: THREE.Color
  waterReflect: THREE.Color
  waterSpecColor: THREE.Color
  /** 0 in bright day -> 1 at dusk/night. Drives lamp posts, storefront interior glow, and bridge lanterns. */
  lanternGlow: number
  /** 0 in day -> 1 at night. Drives starfield and fireflies. */
  nightFactor: number
  /** Sun disc elevation in [0, 1] for atmospheric warmth. */
  daylight: number
  bloomIntensity: number
}

interface Keyframe {
  hour: number
  skyTop: string
  skyHorizon: string
  skyBottom: string
  fog: string
  sunColor: string
  sunIntensity: number
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  waterDeep: string
  waterShallow: string
  waterReflect: string
  waterSpec: string
  lanternGlow: number
  nightFactor: number
  bloom: number
}

const KEYFRAMES: Keyframe[] = [
  {
    hour: 0.0, // Midnight
    skyTop: '#081024',
    skyHorizon: '#162442',
    skyBottom: '#0e172c',
    fog: '#15223c',
    sunColor: '#9db9ff',
    sunIntensity: 0.42,
    hemiSky: '#2d4473',
    hemiGround: '#1a2328',
    hemiIntensity: 0.45,
    waterDeep: '#0d2238',
    waterShallow: '#1b3e59',
    waterReflect: '#25426b',
    waterSpec: '#c5dcff',
    lanternGlow: 1.0,
    nightFactor: 1.0,
    bloom: 0.52,
  },
  {
    hour: 4.5, // Pre-dawn
    skyTop: '#162144',
    skyHorizon: '#483e66',
    skyBottom: '#2b2842',
    fog: '#3d395a',
    sunColor: '#c9a6e8',
    sunIntensity: 0.48,
    hemiSky: '#585282',
    hemiGround: '#2a2e33',
    hemiIntensity: 0.55,
    waterDeep: '#19324d',
    waterShallow: '#2d5370',
    waterReflect: '#665c87',
    waterSpec: '#f5d4b8',
    lanternGlow: 0.92,
    nightFactor: 0.85,
    bloom: 0.45,
  },
  {
    hour: 6.2, // Sunrise
    skyTop: '#4c7cb8',
    skyHorizon: '#ffad78',
    skyBottom: '#ffd3a3',
    fog: '#f5be95',
    sunColor: '#ffba7a',
    sunIntensity: 1.65,
    hemiSky: '#ffd9bd',
    hemiGround: '#6f7c5c',
    hemiIntensity: 0.95,
    waterDeep: '#2e6782',
    waterShallow: '#5897a6',
    waterReflect: '#ffb98c',
    waterSpec: '#ffe1b5',
    lanternGlow: 0.35,
    nightFactor: 0.15,
    bloom: 0.32,
  },
  {
    hour: 8.5, // Soft Pastel Morning (Park_v2.webp mood!)
    skyTop: '#8aaad2',
    skyHorizon: '#ebd7d2',
    skyBottom: '#f2e4d4',
    fog: '#e6d8cc',
    sunColor: '#ffedd4',
    sunIntensity: 2.05,
    hemiSky: '#efe2dc',
    hemiGround: '#878b64',
    hemiIntensity: 1.08,
    waterDeep: '#5b7988',
    waterShallow: '#7e9da6',
    waterReflect: '#e5d4d0',
    waterSpec: '#fff6e2',
    lanternGlow: 0.14,
    nightFactor: 0.0,
    bloom: 0.18,
  },
  {
    hour: 12.5, // Soft Neutral Midday
    skyTop: '#84acd6',
    skyHorizon: '#e4ddd9',
    skyBottom: '#ece4d8',
    fog: '#e3dcd2',
    sunColor: '#fff5e6',
    sunIntensity: 2.25,
    hemiSky: '#ebe8e6',
    hemiGround: '#8b9268',
    hemiIntensity: 1.15,
    waterDeep: '#587c8c',
    waterShallow: '#7ea2ac',
    waterReflect: '#dce0e6',
    waterSpec: '#fffaf0',
    lanternGlow: 0.08,
    nightFactor: 0.0,
    bloom: 0.16,
  },
  {
    hour: 16.5, // Warm Pastel Afternoon (Park_v2.webp signature)
    skyTop: '#8a9cc4',
    skyHorizon: '#f2cfb8',
    skyBottom: '#f0dec8',
    fog: '#e8d4c0',
    sunColor: '#ffdcaf',
    sunIntensity: 2.05,
    hemiSky: '#f5dec9',
    hemiGround: '#8a8660',
    hemiIntensity: 1.05,
    waterDeep: '#597486',
    waterShallow: '#809ba4',
    waterReflect: '#f0ccb8',
    waterSpec: '#ffedd0',
    lanternGlow: 0.25,
    nightFactor: 0.0,
    bloom: 0.24,
  },
  {
    hour: 18.4, // Golden Hour / Sunset
    skyTop: '#3e528f',
    skyHorizon: '#ff8a5c',
    skyBottom: '#ffc085',
    fog: '#e59a74',
    sunColor: '#ff9552',
    sunIntensity: 1.65,
    hemiSky: '#ffb892',
    hemiGround: '#5f5b4a',
    hemiIntensity: 0.88,
    waterDeep: '#294869',
    waterShallow: '#59748a',
    waterReflect: '#ff966b',
    waterSpec: '#ffd194',
    lanternGlow: 0.72,
    nightFactor: 0.28,
    bloom: 0.42,
  },
  {
    hour: 20.0, // Blue Hour / Twilight
    skyTop: '#162044',
    skyHorizon: '#4c3e6b',
    skyBottom: '#292745',
    fog: '#353154',
    sunColor: '#98aef0',
    sunIntensity: 0.58,
    hemiSky: '#52578a',
    hemiGround: '#242b30',
    hemiIntensity: 0.56,
    waterDeep: '#152d48',
    waterShallow: '#284a68',
    waterReflect: '#574e7a',
    waterSpec: '#d2d8ff',
    lanternGlow: 0.96,
    nightFactor: 0.82,
    bloom: 0.50,
  },
  {
    hour: 22.0, // Starry Night
    skyTop: '#0a1228',
    skyHorizon: '#182747',
    skyBottom: '#0f1930',
    fog: '#162440',
    sunColor: '#9db9ff',
    sunIntensity: 0.44,
    hemiSky: '#2e4675',
    hemiGround: '#1a2328',
    hemiIntensity: 0.46,
    waterDeep: '#0d2238',
    waterShallow: '#1b3e59',
    waterReflect: '#25426b',
    waterSpec: '#c5dcff',
    lanternGlow: 1.0,
    nightFactor: 1.0,
    bloom: 0.54,
  },
  {
    hour: 24.0, // Wrap back to Midnight
    skyTop: '#081024',
    skyHorizon: '#162442',
    skyBottom: '#0e172c',
    fog: '#15223c',
    sunColor: '#9db9ff',
    sunIntensity: 0.42,
    hemiSky: '#2d4473',
    hemiGround: '#1a2328',
    hemiIntensity: 0.45,
    waterDeep: '#0d2238',
    waterShallow: '#1b3e59',
    waterReflect: '#25426b',
    waterSpec: '#c5dcff',
    lanternGlow: 1.0,
    nightFactor: 1.0,
    bloom: 0.52,
  },
]

export const TIME_PRESETS: { label: string; hour: number }[] = [
  { label: 'Midnight', hour: 0.0 },
  { label: 'Dawn', hour: 5.5 },
  { label: 'Sunrise', hour: 6.4 },
  { label: 'Morning', hour: 9.2 },
  { label: 'Noon', hour: 12.5 },
  { label: 'Golden Hour', hour: 17.6 },
  { label: 'Sunset', hour: 18.7 },
  { label: 'Twilight', hour: 20.1 },
  { label: 'Night', hour: 22.4 },
]

export function formatClockHour(hour: number): string {
  const hNorm = ((hour % 24) + 24) % 24
  const hh = Math.floor(hNorm)
  const mm = Math.floor((hNorm - hh) * 60)
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export function getPhaseLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24
  if (h < 4.5) return 'Midnight'
  if (h < 5.8) return 'Pre-Dawn'
  if (h < 7.2) return 'Sunrise'
  if (h < 10.8) return 'Morning'
  if (h < 14.8) return 'Midday'
  if (h < 17.0) return 'Afternoon'
  if (h < 18.2) return 'Golden Hour'
  if (h < 19.4) return 'Sunset'
  if (h < 20.8) return 'Twilight'
  return 'Starry Night'
}

const cA = new THREE.Color()
const cB = new THREE.Color()

function lerpHex(a: string, b: string, t: number): THREE.Color {
  cA.set(a)
  cB.set(b)
  return cA.clone().lerp(cB, t)
}

export function evaluateParkTime(rawHour: number): ParkTimeState {
  const hour = ((rawHour % 24) + 24) % 24
  let i = 0
  while (i < KEYFRAMES.length - 2 && hour > KEYFRAMES[i + 1].hour) i++
  const k0 = KEYFRAMES[i]
  const k1 = KEYFRAMES[i + 1]
  const span = Math.max(0.0001, k1.hour - k0.hour)
  const rawT = (hour - k0.hour) / span
  // Smoothstep easing for buttery sky transitions
  const t = rawT * rawT * (3 - 2 * rawT)

  // Solar arc: rises at 6:00 (East, +X), peaks at 12:30 (South-High), sets at 19:00 (West, -X)
  const sunAngle = ((hour - 6.0) / 13.0) * Math.PI
  const sunElevation = Math.sin(sunAngle)
  const isDaySun = sunElevation > -0.08
  const sunRadius = 22
  const sunPos: [number, number, number] = isDaySun
    ? [
        Math.cos(sunAngle) * -sunRadius * 0.85,
        Math.max(2.2, sunElevation * 16.5),
        7.5 + (1 - Math.max(0, sunElevation)) * 5.0,
      ]
    : [
        Math.cos(sunAngle + Math.PI) * -16,
        Math.max(6.5, Math.abs(sunElevation) * 14),
        -9.0,
      ]

  const moonAngle = ((hour + 6.0) % 24) / 24 * Math.PI * 2
  const moonPos: [number, number, number] = [
    Math.cos(moonAngle) * 18,
    Math.max(4.5, Math.sin(moonAngle) * 14 + 6),
    -14,
  ]

  const nightFactor = THREE.MathUtils.lerp(k0.nightFactor, k1.nightFactor, t)

  return {
    hour,
    phaseLabel: getPhaseLabel(hour),
    skyTop: lerpHex(k0.skyTop, k1.skyTop, t),
    skyHorizon: lerpHex(k0.skyHorizon, k1.skyHorizon, t),
    skyBottom: lerpHex(k0.skyBottom, k1.skyBottom, t),
    fogColor: lerpHex(k0.fog, k1.fog, t),
    sunPos,
    sunColor: lerpHex(k0.sunColor, k1.sunColor, t),
    sunIntensity: THREE.MathUtils.lerp(k0.sunIntensity, k1.sunIntensity, t),
    moonPos,
    moonIntensity: nightFactor * 0.65,
    hemiSky: lerpHex(k0.hemiSky, k1.hemiSky, t),
    hemiGround: lerpHex(k0.hemiGround, k1.hemiGround, t),
    hemiIntensity: THREE.MathUtils.lerp(k0.hemiIntensity, k1.hemiIntensity, t),
    waterDeep: lerpHex(k0.waterDeep, k1.waterDeep, t),
    waterShallow: lerpHex(k0.waterShallow, k1.waterShallow, t),
    waterReflect: lerpHex(k0.waterReflect, k1.waterReflect, t),
    waterSpecColor: lerpHex(k0.waterSpec, k1.waterSpec, t),
    lanternGlow: THREE.MathUtils.lerp(k0.lanternGlow, k1.lanternGlow, t),
    nightFactor,
    daylight: 1 - nightFactor,
    bloomIntensity: THREE.MathUtils.lerp(k0.bloom, k1.bloom, t),
  }
}
