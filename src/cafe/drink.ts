import type { FruitKind, Recipe, RecipeStep } from './recipes'

/** Everything the 3D drink needs to show the state of a recipe, independent of rendering. */
export type DrinkLook = {
  /** Liquid level, 0..1 of the vessel's usable height */
  fill: number
  bottom: string
  /** Optional middle band for 3-layer signatures (e.g. honey / milk / matcha or berry / milk / matcha) */
  mid: string
  top: string
  /** Where the bottom layer ends, as a fraction of the liquid height */
  split: number
  /** Where the middle layer ends, as a fraction of the liquid height */
  splitMid: number
  foam: number
  foamColor: string
  /** Sifted powder mound, 0..1 */
  powder: number
  ice: number
  fruit: { kind: FruitKind; color: string; count: number }[]
  /** How crushed the fruit is, 0..1 */
  crushed: number
  /** Juice/pulp release intensity, 0..1 */
  pulp: number
  pulpColor: string
  /** Honey swirl/coil strength, 0..1 */
  honey: number
  /** Unfurling steeped tea leaves, 0..1 */
  steepLeaves: number
  steam: number
  /** 0..1 slide of the finished drink towards the guest */
  served: number
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Linear blend of two #rrggbb colours. */
export function mixColor(a: string, b: string, t: number): string {
  const k = clamp01(t)
  const ca = hex(a)
  const cb = hex(b)
  const out = ca.map((v, i) => Math.round(v + (cb[i] - v) * k))
  return `#${out.map(v => v.toString(16).padStart(2, '0')).join('')}`
}

export function emptyDrink(): DrinkLook {
  return {
    fill: 0,
    bottom: '#ffffff',
    mid: '#ffffff',
    top: '#ffffff',
    split: 1,
    splitMid: 1,
    foam: 0,
    foamColor: '#f6f1e2',
    powder: 0,
    ice: 0,
    fruit: [],
    crushed: 0,
    pulp: 0,
    pulpColor: '#e04a5c',
    honey: 0,
    steepLeaves: 0,
    steam: 0,
    served: 0,
  }
}

const MATCHA_POWDER = '#7fa83a'

/** Apply one step at `amount` (0 = not started, 1 = done; pours may overshoot past 1). */
function applyStep(d: DrinkLook, step: RecipeStep, amount: number) {
  const p = Math.max(0, amount)
  const k = clamp01(p)
  switch (step.action) {
    case 'sift':
      d.powder = clamp01(d.powder + k)
      break
    case 'pour': {
      const level = step.level ?? 0.7
      const before = d.fill
      // Past the line the drink keeps rising, so overpouring is visible
      const target = p <= 1 ? before + (level - before) * p : level + (p - 1) * (1 - level) * 1.6
      d.fill = Math.min(1, Math.max(before, target))
      const added = d.fill - before
      const color = step.color ?? '#ffffff'
      if (before <= 0.001) {
        d.bottom = color
        d.mid = color
        d.top = color
        d.split = 1
        d.splitMid = 1
      } else if (step.layer === 'top') {
        // Preserve 3 distinct bands when layering (e.g. honey/berry -> milk -> emerald matcha)
        const boundary = before / Math.max(d.fill, 0.001)
        if (d.split >= 0.999) {
          d.split = boundary
          d.splitMid = 1
          d.mid = color
          d.top = color
        } else if (d.splitMid >= 0.999) {
          d.splitMid = boundary
          d.top = color
        } else {
          d.mid = d.top
          d.splitMid = boundary
          d.top = color
        }
      } else {
        const w = added / Math.max(d.fill, 0.001)
        d.top = mixColor(d.top, color, w)
        d.mid = mixColor(d.mid, color, w)
        // Keep honey/fruit base distinct if a thick base was laid down first
        if (d.honey > 0.3 || d.pulp > 0.3) {
          d.split = Math.min(d.split, Math.max(0.14, before / Math.max(d.fill, 0.001)))
          d.mid = color
          d.top = color
        } else {
          d.bottom = mixColor(d.bottom, color, w)
        }
      }
      // Powder dissolves into whatever is poured on it
      if (d.powder > 0 && added > 0) {
        d.top = mixColor(d.top, MATCHA_POWDER, 0.35 * d.powder)
        d.mid = mixColor(d.mid, MATCHA_POWDER, 0.35 * d.powder)
        d.bottom = mixColor(d.bottom, MATCHA_POWDER, 0.35 * d.powder)
        d.powder = Math.max(0, d.powder - k)
      }
      break
    }
    case 'honey': {
      const color = step.color ?? '#e8a62a'
      d.honey = Math.max(d.honey, k)
      if (d.fill < 0.05) {
        d.fill = Math.max(d.fill, (step.level ?? 0.14) * k)
        d.bottom = color
        d.mid = color
        d.top = color
        d.split = 1
        d.splitMid = 1
      } else {
        d.top = mixColor(d.top, color, 0.18 * k)
        d.mid = mixColor(d.mid, color, 0.18 * k)
        d.bottom = mixColor(d.bottom, color, 0.25 * k)
      }
      break
    }
    case 'steep': {
      const color = step.color ?? '#c27a32'
      d.steepLeaves = Math.max(d.steepLeaves, k)
      d.top = mixColor(d.top, color, k)
      d.mid = mixColor(d.mid, color, k)
      d.bottom = mixColor(d.bottom, color, k)
      break
    }
    case 'ice':
      d.ice += (step.count ?? 3) * k
      break
    case 'fruit': {
      const count = (step.count ?? 3) * k
      if (count > 0) d.fruit.push({ kind: step.fruit ?? 'strawberry', color: step.color ?? '#e04a5c', count })
      break
    }
    case 'muddle': {
      d.crushed = k
      const color = step.color ?? d.fruit[0]?.color ?? '#e04a5c'
      d.pulp = Math.max(d.pulp, k)
      d.pulpColor = color
      // Crushed fruit releases glistening juice & pulp puree at the bottom of the vessel
      const puree = 0.24 * k
      if (d.fill < puree) {
        d.fill = puree
        d.bottom = color
        d.mid = color
        d.top = color
        d.split = 1
        d.splitMid = 1
      } else {
        d.bottom = mixColor(d.bottom, color, 0.65 * k)
      }
      break
    }
    case 'whisk':
      if (d.powder > 0) {
        d.top = mixColor(d.top, MATCHA_POWDER, d.powder * k)
        d.mid = mixColor(d.mid, MATCHA_POWDER, d.powder * k)
        d.bottom = mixColor(d.bottom, MATCHA_POWDER, d.powder * k)
        d.powder *= 1 - k
      }
      if (step.color) {
        d.top = mixColor(d.top, step.color, 0.7 * k)
        d.mid = mixColor(d.mid, step.color, 0.7 * k)
        d.bottom = mixColor(d.bottom, step.color, 0.7 * k)
      }
      d.foam = Math.max(d.foam, 0.78 * k)
      d.foamColor = mixColor(d.top, '#ffffff', 0.45)
      break
    case 'foam':
      d.foam = Math.max(d.foam, k)
      d.foamColor = step.color ?? '#f6f1e2'
      break
    case 'serve':
      d.served = k
      break
  }
}

/** The drink after `stepIndex` completed steps, with the current step at `progress`. */
export function composeDrink(recipe: Recipe, stepIndex: number, progress = 0): DrinkLook {
  const d = emptyDrink()
  recipe.steps.forEach((step, i) => {
    if (i < stepIndex) applyStep(d, step, 1)
    else if (i === stepIndex) applyStep(d, step, progress)
  })
  d.steam = recipe.hot && d.fill > 0.25 ? 1 : 0
  return d
}

/** The finished drink, used for order previews. */
export const finishedDrink = (recipe: Recipe) => composeDrink(recipe, recipe.steps.length)
