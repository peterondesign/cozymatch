export type MinigameKind =
  | 'tapRush'
  | 'timingTap'
  | 'holdRelease'
  | 'tapFill'
  | 'followBall'
  | 'dodgeTap'
  | 'spinAlign'
  | 'followPulse'

export type VisualStepKind =
  | 'sift'
  | 'hotWater'
  | 'whisk'
  | 'foam'
  | 'alignBowl'
  | 'dissolveHoney'
  | 'mashStrawberry'
  | 'strawberryBase'
  | 'mashBlueberry'
  | 'addMilk'
  | 'addIce'
  | 'pourMatcha'
  | 'serve'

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

export type RecipeStep = {
  id: string
  label: string
  minigame: MinigameKind
  visual: VisualStepKind
  icon: StepIconKind
  hint: string
  ingredientId?: string
}

export type VesselKind = 'bowl' | 'glass'

export type Recipe = {
  id: string
  name: string
  vessel: VesselKind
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
  totalCoins: number
  ruinedSteps: number
  reason?: 'low-quality' | 'ruined-steps' | 'patience'
}

export const MINIGAME_META: Record<MinigameKind, { title: string; subtitle: string; controls: string }> = {
  tapRush: {
    title: 'TAP RUSH',
    subtitle: 'Tap rapidly to hold the marker in the green zone!',
    controls: 'Tap / Click / Space',
  },
  timingTap: {
    title: 'TIMING TAP',
    subtitle: 'Tap right when the orb enters the emerald arc!',
    controls: 'Tap / Click / Space',
  },
  holdRelease: {
    title: 'HOLD & RELEASE',
    subtitle: 'Press & hold, then release inside the green arc!',
    controls: 'Hold & Release / Space',
  },
  tapFill: {
    title: 'TAP & FILL',
    subtitle: 'Tap rhythmically to fill right up to the gold line!',
    controls: 'Tap / Click / Space',
  },
  followBall: {
    title: 'FOLLOW THE BALL',
    subtitle: 'Keep your whisk light on the gliding matcha orb!',
    controls: 'Move Pointer / WASD / Arrows',
  },
  dodgeTap: {
    title: 'DODGE TAP',
    subtitle: 'Tap the glowing green ice cues — avoid red splashes!',
    controls: 'Click / ← → Arrows / A D',
  },
  spinAlign: {
    title: 'SPIN ALIGN',
    subtitle: 'Rotate the dial until the crest locks in the green arc!',
    controls: 'Drag / ← → / Tap Lock',
  },
  followPulse: {
    title: 'FOLLOW PULSE',
    subtitle: 'Tap right as the pulsing ring meets the golden core!',
    controls: 'Tap / Click / Space',
  },
}

export const RECIPES: Recipe[] = [
  {
    id: 'hot-matcha',
    name: 'Traditional Hot Matcha',
    vessel: 'bowl',
    baseColor: '#769a38',
    accentColor: '#c7df75',
    basePay: 28,
    patienceSec: 75,
    steps: [
      { id: 'sift', label: 'Sift', minigame: 'timingTap', visual: 'sift', icon: 'sifter', hint: 'Tap once in the emerald arc to sift matcha', ingredientId: 'matcha' },
      { id: 'water', label: 'Add Water', minigame: 'timingTap', visual: 'hotWater', icon: 'kettle', hint: 'Pour 80°C water right on the mark', ingredientId: 'water' },
      { id: 'whisk', label: 'Whisk', minigame: 'holdRelease', visual: 'whisk', icon: 'whisk', hint: 'Hold to briskly whisk the matcha' },
      { id: 'foam', label: 'Whisk to Foam', minigame: 'tapFill', visual: 'foam', icon: 'bowl', hint: 'Build velvety jade microfoam' },
      { id: 'align', label: 'Align Bowl', minigame: 'spinAlign', visual: 'alignBowl', icon: 'bowl', hint: 'Turn the bowl face toward your guest' },
      { id: 'serve', label: 'Serve', minigame: 'followPulse', visual: 'serve', icon: 'leaf', hint: 'Present with calm precision' },
    ],
  },
  {
    id: 'honey-iced-matcha',
    name: 'Honey Iced Matcha Latte',
    vessel: 'glass',
    baseColor: '#e8a832',
    layerColor: '#fff5df',
    accentColor: '#78a039',
    basePay: 34,
    patienceSec: 78,
    steps: [
      { id: 'honey', label: 'Dissolve Honey', minigame: 'holdRelease', visual: 'dissolveHoney', icon: 'honey', hint: 'Hold & release to swirl golden honey', ingredientId: 'honey' },
      { id: 'whisk', label: 'Whisk Matcha', minigame: 'followBall', visual: 'whisk', icon: 'whisk', hint: 'Follow the W-whisk rhythm', ingredientId: 'matcha' },
      { id: 'milk', label: 'Add Milk', minigame: 'tapFill', visual: 'addMilk', icon: 'milk', hint: 'Pour chilled milk to the rim line', ingredientId: 'milk' },
      { id: 'ice', label: 'Add Ice', minigame: 'dodgeTap', visual: 'addIce', icon: 'ice', hint: 'Drop crisp cubes without splashing', ingredientId: 'ice' },
      { id: 'pour', label: 'Pour Matcha', minigame: 'timingTap', visual: 'pourMatcha', icon: 'pour', hint: 'Float emerald matcha over the milk' },
      { id: 'serve', label: 'Serve', minigame: 'followPulse', visual: 'serve', icon: 'leaf', hint: 'Slide the chilled glass across' },
    ],
  },
  {
    id: 'strawberry-iced-matcha',
    name: 'Strawberry Iced Matcha',
    vessel: 'glass',
    baseColor: '#d94848',
    layerColor: '#fff2e4',
    accentColor: '#739b38',
    basePay: 38,
    patienceSec: 80,
    steps: [
      { id: 'mash', label: 'Mash Strawberry', minigame: 'holdRelease', visual: 'mashStrawberry', icon: 'strawberry', hint: 'Hold & release to muddle garden strawberries', ingredientId: 'strawberry' },
      { id: 'base', label: 'Strawberry Base', minigame: 'tapFill', visual: 'strawberryBase', icon: 'strawberry', hint: 'Spoon ruby compote into the glass', ingredientId: 'sugar' },
      { id: 'ice', label: 'Add Ice', minigame: 'dodgeTap', visual: 'addIce', icon: 'ice', hint: 'Catch clear ice cubes cleanly', ingredientId: 'ice' },
      { id: 'whisk', label: 'Whisk Matcha', minigame: 'followBall', visual: 'whisk', icon: 'whisk', hint: 'Whisk a vibrant ceremonial shot', ingredientId: 'matcha' },
      { id: 'pour', label: 'Pour Matcha', minigame: 'spinAlign', visual: 'pourMatcha', icon: 'pour', hint: 'Align the steady green pour' },
      { id: 'serve', label: 'Serve', minigame: 'followPulse', visual: 'serve', icon: 'leaf', hint: 'Serve the layered berry matcha' },
    ],
  },
  {
    id: 'blueberry-cream-matcha',
    name: 'Blueberry Cream Matcha',
    vessel: 'glass',
    baseColor: '#4c5fa3',
    layerColor: '#f6f0ff',
    accentColor: '#7ea43d',
    basePay: 36,
    patienceSec: 78,
    steps: [
      { id: 'crush', label: 'Crush Berries', minigame: 'holdRelease', visual: 'mashBlueberry', icon: 'blueberry', hint: 'Hold & release to press juicy blueberries', ingredientId: 'blueberry' },
      { id: 'cream', label: 'Pour Cream', minigame: 'holdRelease', visual: 'addMilk', icon: 'milk', hint: 'Hold to pour silky cream', ingredientId: 'milk' },
      { id: 'ice', label: 'Add Ice', minigame: 'dodgeTap', visual: 'addIce', icon: 'ice', hint: 'Drop frosty cubes cleanly', ingredientId: 'ice' },
      { id: 'whisk', label: 'Whisk Matcha', minigame: 'followBall', visual: 'whisk', icon: 'whisk', hint: 'Trace the smooth whisk curve', ingredientId: 'matcha' },
      { id: 'pour', label: 'Pour Matcha', minigame: 'timingTap', visual: 'pourMatcha', icon: 'pour', hint: 'Time the velvety green float' },
      { id: 'serve', label: 'Serve', minigame: 'followPulse', visual: 'serve', icon: 'leaf', hint: 'Serve with a warm smile' },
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
}): OrderOutcome {
  const { recipe, stepScores, streak, pantryMatches, patienceDepleted = false } = params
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
      totalCoins: 0,
      ruinedSteps,
      reason: 'low-quality',
    }
  }

  const pantryBonus = pantryMatches * 4
  if (quality >= EXCELLENT_THRESHOLD && ruinedSteps === 0) {
    const tipCoins = Math.round(recipe.basePay * 0.6)
    const streakBonus = Math.min(streak, 5) * 5
    const totalCoins = recipe.basePay + tipCoins + pantryBonus + streakBonus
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
      totalCoins,
      ruinedSteps,
    }
  }

  const tipCoins = Math.round(recipe.basePay * 0.25)
  const streakBonus = Math.min(streak, 3) * 2
  const totalCoins = recipe.basePay + tipCoins + pantryBonus + streakBonus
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
    totalCoins,
    ruinedSteps,
  }
}

export function pickOrder(index: number): { recipe: Recipe; customer: CustomerSpec } {
  const recipe = RECIPES[index % RECIPES.length]
  const customer = CUSTOMERS[index % CUSTOMERS.length]
  return { recipe, customer }
}
