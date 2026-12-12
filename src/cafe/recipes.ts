export type StepIconKind =
  | 'sifter'
  | 'kettle'
  | 'whisk'
  | 'bowl'
  | 'honey'
  | 'strawberry'
  | 'blueberry'
  | 'milk'
  | 'ice'
  | 'pour'
  | 'leaf'

/** Reusable preparation actions; every recipe is composed from these. */
export type PrepActionKind =
  | 'sift'
  | 'pour'
  | 'steep'
  | 'honey'
  | 'ice'
  | 'fruit'
  | 'muddle'
  | 'whisk'
  | 'foam'
  | 'serve'

/** Short interactions, each ≤ ~3 s, shared by the actions above. */
export type QteKind = 'tap' | 'hold' | 'drop' | 'chop' | 'rhythm' | 'present'

export type LiquidKind = 'water' | 'milk' | 'tea' | 'matcha'
export type FruitKind = 'strawberry' | 'peach' | 'mango' | 'watermelon' | 'blueberry' | 'banana'

export type RecipeStep = {
  id: string
  label: string
  action: PrepActionKind
  /** Colour this step gives the drink */
  color?: string
  /** Target fill (0..1 of the vessel) for pours and honey */
  level?: number
  liquid?: LiquidKind
  fruit?: FruitKind
  /** Pieces for ice and fruit */
  count?: number
  /** 'top' floats a new layer; otherwise the pour mixes in */
  layer?: 'mix' | 'top'
  icon: StepIconKind
  hint: string
  ingredientId?: string
}

export type VesselKind = 'bowl' | 'glass' | 'cup'

export type Recipe = {
  id: string
  name: string
  vessel: VesselKind
  hot: boolean
  baseColor: string
  layerColor?: string
  accentColor: string
  basePay: number
  patienceSec: number
  steps: RecipeStep[]
}

export type CustomerSpec = {
  id: string
  name: string
  greeting: string
  excellentLine: string
  goodLine: string
  lossLine: string
  skin: string
  hair: string
  hairStyle: 'grandpa' | 'bob' | 'bun' | 'short' | 'wavy' | 'beret'
  outfit: string
  shirt: string
  blush: string
  glasses?: boolean
  accent?: string
}

export type StepGrade = 'excellent' | 'good' | 'okay' | 'messy'

export type OutcomeKind = 'excellent' | 'win' | 'loss'

export type OrderOutcome = {
  kind: OutcomeKind
  stars: 0 | 2 | 3
  quality: number
  title: string
  subtitle: string
  baseCoins: number
  tipCoins: number
  pantryBonus: number
  streakBonus: number
  /** Gold added (or, under a poor-conversation penalty, removed) by the active park multiplier */
  boostCoins: number
  /** The park conversation multiplier applied to this order */
  multiplier: number
  totalCoins: number
  ruinedSteps: number
  reason?: 'low-quality' | 'ruined-steps' | 'patience'
}

/** Colours the drink takes on as each ingredient goes in. */
export const INGREDIENT_COLORS = {
  hotWater: '#d9e4d4',
  coldWater: '#dcebef',
  matcha: '#7fa83a',
  matchaShot: '#6f9a2e',
  greenTea: '#a3b552',
  blackTea: '#c27a32',
  milk: '#f4eee0',
  steamedMilk: '#f1e6d0',
  honey: '#e8a62a',
  strawberry: '#e04a5c',
  peach: '#f4a36a',
  mango: '#f6b330',
  watermelon: '#ee5b6c',
  blueberry: '#5a4596',
  banana: '#f2dd94',
} as const

type StepSpec = Omit<RecipeStep, 'icon'> & Partial<Pick<RecipeStep, 'icon'>>

const ACTION_ICON: Record<PrepActionKind, StepIconKind> = {
  sift: 'sifter',
  pour: 'kettle',
  steep: 'kettle',
  honey: 'honey',
  ice: 'ice',
  fruit: 'strawberry',
  muddle: 'strawberry',
  whisk: 'whisk',
  foam: 'bowl',
  serve: 'leaf',
}

/** The interaction each preparation action uses. Each is short and mirrors the physical gesture. */
export const ACTION_QTE: Record<PrepActionKind, QteKind> = {
  sift: 'tap',
  pour: 'hold',
  steep: 'hold',
  honey: 'hold',
  ice: 'drop',
  fruit: 'chop',
  muddle: 'rhythm',
  whisk: 'rhythm',
  foam: 'rhythm',
  serve: 'present',
}

const step = (spec: StepSpec): RecipeStep => ({ icon: ACTION_ICON[spec.action], ...spec })
const C = INGREDIENT_COLORS

export const RECIPES: Recipe[] = [
  {
    id: 'hot-matcha',
    name: 'Traditional Hot Matcha',
    vessel: 'bowl',
    hot: true,
    baseColor: C.matcha,
    accentColor: '#cfe39a',
    basePay: 58,
    patienceSec: 70,
    steps: [
      step({ id: 'sift', action: 'sift', label: 'Sift matcha', hint: 'Tap when the dot reaches the green', color: C.matcha, ingredientId: 'matcha' }),
      step({ id: 'water', action: 'pour', label: 'Pour 80° water', hint: 'Hold to pour, let go on the line', liquid: 'water', level: 0.62, color: C.hotWater, ingredientId: 'water' }),
      step({ id: 'whisk', action: 'whisk', label: 'Whisk', hint: 'Tap on each beat to whisk in a W', color: C.matcha }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'honey-iced-matcha',
    name: 'Honey Iced Matcha Latte',
    vessel: 'glass',
    hot: false,
    baseColor: C.milk,
    layerColor: C.matchaShot,
    accentColor: C.honey,
    basePay: 92,
    patienceSec: 85,
    steps: [
      step({ id: 'honey', action: 'honey', label: 'Drizzle honey', hint: 'Hold to drizzle — honey is slow', color: C.honey, level: 0.1, ingredientId: 'honey' }),
      step({ id: 'ice', action: 'ice', label: 'Add ice', hint: 'Tap when the tongs are over the glass', count: 4, ingredientId: 'ice' }),
      step({ id: 'milk', action: 'pour', label: 'Pour milk', hint: 'Hold to pour, let go on the line', liquid: 'milk', level: 0.6, color: C.milk, ingredientId: 'milk', icon: 'milk' }),
      step({ id: 'matcha', action: 'pour', label: 'Float matcha', hint: 'Pour slowly to float the green layer', liquid: 'matcha', level: 0.88, color: C.matchaShot, layer: 'top', ingredientId: 'matcha', icon: 'pour' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'strawberry-iced-matcha',
    name: 'Strawberry Iced Matcha',
    vessel: 'glass',
    hot: false,
    baseColor: C.strawberry,
    layerColor: C.matchaShot,
    accentColor: '#ffd1d8',
    basePay: 108,
    patienceSec: 90,
    steps: [
      step({ id: 'fruit', action: 'fruit', label: 'Halve strawberries', hint: 'Swipe through the berry or tap on green', fruit: 'strawberry', count: 4, color: C.strawberry, ingredientId: 'strawberry', icon: 'strawberry' }),
      step({ id: 'muddle', action: 'muddle', label: 'Muddle', hint: 'Tap on the beat to press the berries', color: C.strawberry, ingredientId: 'sugar' }),
      step({ id: 'ice', action: 'ice', label: 'Add ice', hint: 'Tap when the tongs are over the glass', count: 3, ingredientId: 'ice' }),
      step({ id: 'milk', action: 'pour', label: 'Pour milk', hint: 'Hold to pour, let go on the line', liquid: 'milk', level: 0.58, color: C.milk, layer: 'top', ingredientId: 'milk', icon: 'milk' }),
      step({ id: 'matcha', action: 'pour', label: 'Float matcha', hint: 'Pour slowly to float the green layer', liquid: 'matcha', level: 0.86, color: C.matchaShot, layer: 'top', ingredientId: 'matcha', icon: 'pour' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'hot-peach-tea',
    name: 'Hot Peach Tea',
    vessel: 'cup',
    hot: true,
    baseColor: C.peach,
    accentColor: '#ffd5b0',
    basePay: 66,
    patienceSec: 75,
    steps: [
      step({ id: 'fruit', action: 'fruit', label: 'Slice peach', hint: 'Swipe through the peach or tap on green', fruit: 'peach', count: 3, color: C.peach, ingredientId: 'peach', icon: 'strawberry' }),
      step({ id: 'water', action: 'pour', label: 'Pour hot water', hint: 'Hold to pour, let go on the line', liquid: 'water', level: 0.7, color: C.hotWater, ingredientId: 'water' }),
      step({ id: 'steep', action: 'steep', label: 'Steep', hint: 'Hold to steep, let go at golden amber', color: '#e0954e', ingredientId: 'tea' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'iced-peach-tea',
    name: 'Iced Peach Tea',
    vessel: 'glass',
    hot: false,
    baseColor: C.blackTea,
    layerColor: C.peach,
    accentColor: '#ffd5b0',
    basePay: 72,
    patienceSec: 80,
    steps: [
      step({ id: 'fruit', action: 'fruit', label: 'Slice peach', hint: 'Swipe through the peach or tap on green', fruit: 'peach', count: 3, color: C.peach, ingredientId: 'peach', icon: 'strawberry' }),
      step({ id: 'muddle', action: 'muddle', label: 'Muddle', hint: 'Tap on the beat to press the peach', color: C.peach }),
      step({ id: 'ice', action: 'ice', label: 'Add ice', hint: 'Tap when the tongs are over the glass', count: 4, ingredientId: 'ice' }),
      step({ id: 'tea', action: 'pour', label: 'Pour cold tea', hint: 'Hold to pour, let go on the line', liquid: 'tea', level: 0.85, color: C.blackTea, layer: 'top', ingredientId: 'tea', icon: 'pour' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'iced-mango-tea',
    name: 'Iced Mango Tea',
    vessel: 'glass',
    hot: false,
    baseColor: C.mango,
    layerColor: C.blackTea,
    accentColor: '#ffe39a',
    basePay: 78,
    patienceSec: 80,
    steps: [
      step({ id: 'fruit', action: 'fruit', label: 'Dice mango', hint: 'Swipe through the mango or tap on green', fruit: 'mango', count: 4, color: C.mango, ingredientId: 'mango', icon: 'strawberry' }),
      step({ id: 'muddle', action: 'muddle', label: 'Muddle', hint: 'Tap on the beat to press the mango', color: C.mango }),
      step({ id: 'tea', action: 'pour', label: 'Pour cold tea', hint: 'Hold to pour, let go on the line', liquid: 'tea', level: 0.7, color: C.blackTea, layer: 'top', ingredientId: 'tea', icon: 'pour' }),
      step({ id: 'ice', action: 'ice', label: 'Top with ice', hint: 'Tap when the tongs are over the glass', count: 3, ingredientId: 'ice' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'iced-watermelon',
    name: 'Iced Watermelon',
    vessel: 'glass',
    hot: false,
    baseColor: C.watermelon,
    accentColor: '#9fd27a',
    basePay: 86,
    patienceSec: 80,
    steps: [
      step({ id: 'fruit', action: 'fruit', label: 'Cut melon wedges', hint: 'Swipe through the melon or tap on green', fruit: 'watermelon', count: 4, color: C.watermelon, ingredientId: 'watermelon', icon: 'strawberry' }),
      step({ id: 'muddle', action: 'muddle', label: 'Muddle', hint: 'Tap on the beat to press the melon', color: C.watermelon }),
      step({ id: 'honey', action: 'honey', label: 'Sweeten with honey', hint: 'Hold to drizzle — honey is slow', color: C.honey, level: 0.24, ingredientId: 'honey' }),
      step({ id: 'ice', action: 'ice', label: 'Add ice', hint: 'Tap when the tongs are over the glass', count: 4, ingredientId: 'ice' }),
      step({ id: 'water', action: 'pour', label: 'Top with water', hint: 'Hold to pour, let go on the line', liquid: 'water', level: 0.85, color: '#f7a3ac', ingredientId: 'water' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'berry-banana-matcha',
    name: 'Berry Banana Matcha',
    vessel: 'glass',
    hot: false,
    baseColor: C.blueberry,
    layerColor: C.matchaShot,
    accentColor: C.banana,
    basePay: 104,
    patienceSec: 95,
    steps: [
      step({ id: 'berries', action: 'fruit', label: 'Halve blueberries', hint: 'Swipe through the berry or tap on green', fruit: 'blueberry', count: 4, color: C.blueberry, ingredientId: 'blueberry', icon: 'blueberry' }),
      step({ id: 'banana', action: 'fruit', label: 'Slice banana rounds', hint: 'Swipe through the banana or tap on green', fruit: 'banana', count: 3, color: C.banana, ingredientId: 'banana', icon: 'strawberry' }),
      step({ id: 'muddle', action: 'muddle', label: 'Muddle', hint: 'Tap on the beat to mash the fruit', color: '#7a5a9a' }),
      step({ id: 'milk', action: 'pour', label: 'Pour milk', hint: 'Hold to pour, let go on the line', liquid: 'milk', level: 0.6, color: C.milk, layer: 'top', ingredientId: 'milk', icon: 'milk' }),
      step({ id: 'matcha', action: 'pour', label: 'Float matcha', hint: 'Pour slowly to float the green layer', liquid: 'matcha', level: 0.88, color: C.matchaShot, layer: 'top', ingredientId: 'matcha', icon: 'pour' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'warm-honey-matcha',
    name: 'Warm Honey Matcha Latte',
    vessel: 'cup',
    hot: true,
    baseColor: '#a8c66a',
    accentColor: C.honey,
    basePay: 90,
    patienceSec: 90,
    steps: [
      step({ id: 'sift', action: 'sift', label: 'Sift matcha', hint: 'Tap when the dot reaches the green', color: C.matcha, ingredientId: 'matcha' }),
      step({ id: 'honey', action: 'honey', label: 'Drizzle honey', hint: 'Hold to drizzle — honey is slow', color: C.honey, level: 0.12, ingredientId: 'honey' }),
      step({ id: 'milk', action: 'pour', label: 'Pour warm milk', hint: 'Hold to pour, let go on the line', liquid: 'milk', level: 0.72, color: C.steamedMilk, ingredientId: 'milk', icon: 'milk' }),
      step({ id: 'whisk', action: 'whisk', label: 'Whisk', hint: 'Tap on each beat to whisk', color: '#a8c66a' }),
      step({ id: 'foam', action: 'foam', label: 'Froth', hint: 'Tap on the beat to build the foam', color: '#e6ecc9' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
  {
    id: 'hot-green-tea',
    name: 'Hot Green Tea',
    vessel: 'cup',
    hot: true,
    baseColor: C.greenTea,
    accentColor: '#e3e7a2',
    basePay: 50,
    patienceSec: 65,
    steps: [
      step({ id: 'water', action: 'pour', label: 'Pour hot water', hint: 'Hold to pour, let go on the line', liquid: 'water', level: 0.72, color: C.hotWater, ingredientId: 'water' }),
      step({ id: 'steep', action: 'steep', label: 'Steep the leaves', hint: 'Hold to steep, let go when it turns gold-green', color: C.greenTea, ingredientId: 'tea' }),
      step({ id: 'serve', action: 'serve', label: 'Present', hint: 'Tap as the ring meets the centre' }),
    ],
  },
]

export const CUSTOMERS: CustomerSpec[] = [
  {
    id: 'kenji',
    name: 'Kenji',
    greeting: 'Good afternoon! Nothing beats a freshly whisked cup.',
    excellentLine: 'Oh! That aroma and foam… truly masterful.',
    goodLine: 'Warm and comforting, thank you kindly!',
    lossLine: 'Ah… perhaps another time when it’s less rushed.',
    skin: '#f5cfa8',
    hair: '#cfd3d8',
    hairStyle: 'grandpa',
    outfit: '#686266',
    shirt: '#ece2cf',
    blush: '#eb9d8c',
  },
  {
    id: 'aya',
    name: 'Aya',
    greeting: 'The cherry blossoms look lovely from your window!',
    excellentLine: 'Wait—this is cafe perfection! Look at those layers!',
    goodLine: 'Mmm, sweet and smooth. Just what I needed!',
    lossLine: 'Oh dear, it spilled a bit too much for me…',
    skin: '#f8d8bc',
    hair: '#4a3228',
    hairStyle: 'bob',
    outfit: '#c97b63',
    shirt: '#fff6e8',
    blush: '#f19b92',
    accent: '#f4b3c2',
  },
  {
    id: 'sota',
    name: 'Sota',
    greeting: 'Just finished a walk through the park—ready for matcha!',
    excellentLine: 'Whoa! That’s easily the best cup in town!',
    goodLine: 'Super refreshing, thanks a bunch!',
    lossLine: 'Hmm, tastes a bit off today. Maybe next time!',
    skin: '#f2c79d',
    hair: '#2f292b',
    hairStyle: 'short',
    outfit: '#4f7359',
    shirt: '#f7efd8',
    blush: '#e69884',
    glasses: true,
  },
  {
    id: 'mio',
    name: 'Mio',
    greeting: 'I could smell the ceremonial matcha from the gate!',
    excellentLine: 'Every single sip is pure velvet! Five stars!',
    goodLine: 'Lovely balance—this made my whole afternoon.',
    lossLine: 'Aw, I was really looking forward to this one…',
    skin: '#f9dcc2',
    hair: '#784830',
    hairStyle: 'bun',
    outfit: '#8c698c',
    shirt: '#fff7ea',
    blush: '#f2a19d',
    accent: '#e9c46a',
  },
  {
    id: 'haru',
    name: 'Haru',
    greeting: 'Take your time—I love watching the whisking craft.',
    excellentLine: 'Sublime! You’ve got real tea-master hands.',
    goodLine: 'Very nice! Cozy and bright.',
    lossLine: 'Oh no, looks like that batch didn’t come together.',
    skin: '#e9bc92',
    hair: '#3b332f',
    hairStyle: 'wavy',
    outfit: '#5a6f8c',
    shirt: '#f5ebd6',
    blush: '#df917e',
  },
  {
    id: 'hana',
    name: 'Hana',
    greeting: 'A little afternoon treat after sketching in the park!',
    excellentLine: 'It’s almost too pretty to drink! Magnificent!',
    goodLine: 'So delicious—thank you so much!',
    lossLine: 'Hmm, I think I’ll pass on this cup, sorry!',
    skin: '#f7d5b5',
    hair: '#5c3d2e',
    hairStyle: 'beret',
    outfit: '#b98a4a',
    shirt: '#fff8ea',
    blush: '#ee9b94',
    accent: '#8a3e4b',
  },
]

export const EXCELLENT_THRESHOLD = 90
export const WIN_THRESHOLD = 60
export const RUINED_STEP_THRESHOLD = 35
export const MAX_RUINED_STEPS = 2

export function gradeStep(score: number): StepGrade {
  const s = Math.round(score)
  if (s >= 90) return 'excellent'
  if (s >= 65) return 'good'
  if (s >= RUINED_STEP_THRESHOLD) return 'okay'
  return 'messy'
}

export function averageQuality(scores: number[]): number {
  if (!scores.length) return 0
  return Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length)
}

export function evaluateOrderOutcome(params: {
  recipe: Recipe
  stepScores: number[]
  streak: number
  pantryMatches: number
  patienceDepleted?: boolean
  /** Active gold multiplier from park conversations */
  goldMultiplier?: number
  /** Chance that a satisfied (non-excellent) guest tips, and the roll it is tested against */
  tipChance?: number
  tipRoll?: number
}): OrderOutcome {
  const { recipe, stepScores, streak, pantryMatches, patienceDepleted = false, goldMultiplier = 1, tipChance = 1, tipRoll = 0 } = params
  const quality = averageQuality(stepScores)
  const ruinedSteps = stepScores.filter(score => score < RUINED_STEP_THRESHOLD).length

  if (patienceDepleted) {
    return {
      kind: 'loss',
      stars: 0,
      quality,
      title: 'Customer Left',
      subtitle: 'They waited too long and wandered back into the park.',
      baseCoins: 0,
      tipCoins: 0,
      pantryBonus: 0,
      streakBonus: 0,
      boostCoins: 0,
      multiplier: goldMultiplier,
      totalCoins: 0,
      ruinedSteps,
      reason: 'patience',
    }
  }

  if (ruinedSteps >= MAX_RUINED_STEPS) {
    return {
      kind: 'loss',
      stars: 0,
      quality,
      title: 'Order Ruined',
      subtitle: `${ruinedSteps} messy steps spoiled the cup. Try a steadier hand!`,
      baseCoins: 0,
      tipCoins: 0,
      pantryBonus: 0,
      streakBonus: 0,
      boostCoins: 0,
      multiplier: goldMultiplier,
      totalCoins: 0,
      ruinedSteps,
      reason: 'ruined-steps',
    }
  }

  if (quality < WIN_THRESHOLD) {
    return {
      kind: 'loss',
      stars: 0,
      quality,
      title: 'Not Quite Right',
      subtitle: `Order quality was ${quality}% (needs ${WIN_THRESHOLD}%+ to serve).`,
      baseCoins: 0,
      tipCoins: 0,
      pantryBonus: 0,
      streakBonus: 0,
      boostCoins: 0,
      multiplier: goldMultiplier,
      totalCoins: 0,
      ruinedSteps,
      reason: 'low-quality',
    }
  }

  const pantryBonus = pantryMatches * 4
  if (quality >= EXCELLENT_THRESHOLD && ruinedSteps === 0) {
    const tipCoins = Math.round(recipe.basePay * 0.6)
    const streakBonus = Math.min(streak, 5) * 5
    const earned = recipe.basePay + tipCoins + pantryBonus + streakBonus
    const totalCoins = Math.max(0, Math.round(earned * goldMultiplier))
    return {
      kind: 'excellent',
      stars: 3,
      quality,
      title: 'Excellent Craft!',
      subtitle: 'Ceremonial perfection — your guest is overjoyed!',
      baseCoins: recipe.basePay,
      tipCoins,
      pantryBonus,
      streakBonus,
      boostCoins: totalCoins - earned,
      multiplier: goldMultiplier,
      totalCoins,
      ruinedSteps,
    }
  }

  const tipCoins = tipRoll < tipChance ? Math.round(recipe.basePay * 0.25) : 0
  const streakBonus = Math.min(streak, 3) * 2
  const earned = recipe.basePay + tipCoins + pantryBonus + streakBonus
  const totalCoins = Math.max(0, Math.round(earned * goldMultiplier))
  return {
    kind: 'win',
    stars: 2,
    quality,
    title: 'A Cozy Cup',
    subtitle: 'Warmly prepared and happily enjoyed.',
    baseCoins: recipe.basePay,
    tipCoins,
    pantryBonus,
    streakBonus,
    boostCoins: totalCoins - earned,
    multiplier: goldMultiplier,
    totalCoins,
    ruinedSteps,
  }
}

export function pickOrder(index: number): { recipe: Recipe; customer: CustomerSpec } {
  const recipe = RECIPES[index % RECIPES.length]
  const customer = CUSTOMERS[index % CUSTOMERS.length]
  return { recipe, customer }
}
