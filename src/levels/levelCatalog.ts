export type DifficultyTier = 'easy' | 'moderate' | 'hard' | 'impossible'

export type ObjectiveKind =
  | 'serve'
  | 'earnGold'
  | 'harvest'
  | 'visitGrocer'
  | 'buyGrocer'
  | 'recruitPark'
  | 'perfectServe'

export type ObjectiveDef = {
  id: string
  kind: ObjectiveKind
  label: string
  target: number
}

export type LevelDef = {
  id: number
  act: 1 | 2 | 3 | 4
  difficulty: DifficultyTier
  title: string
  storyBeat: string
  minQuality: number
  patienceMultiplier: number
  qteSpeedMultiplier: number
  missedGardenPenalty: number
  grocerLocked?: boolean
  goldTarget: number
  unlock: string
  objectives: ObjectiveDef[]
}

export const LEVELS: LevelDef[] = [
  // ACT I · Levels 1–5 (Extremely Easy — "The Borrowed Whisk")
  {
    id: 1, act: 1, difficulty: 'easy', title: 'First Whisk',
    storyBeat: 'Open the shutter; Kenji orders your very first hot matcha.',
    minQuality: 50, patienceMultiplier: 1.35, qteSpeedMultiplier: 0.85, missedGardenPenalty: 2.5, goldTarget: 60,
    unlock: 'Unlocks Sakura Park',
    objectives: [
      { id: 'serve', kind: 'serve', label: 'Serve 3 customers', target: 3 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 60 gold', target: 60 },
    ],
  },
  {
    id: 2, act: 1, difficulty: 'easy', title: "Grandma's Planter",
    storyBeat: 'Tend and harvest the overgrown matcha bed in the park.',
    minQuality: 50, patienceMultiplier: 1.3, qteSpeedMultiplier: 0.88, missedGardenPenalty: 2.5, goldTarget: 120,
    unlock: 'Unlocks Corner Grocer',
    objectives: [
      { id: 'harvest', kind: 'harvest', label: 'Harvest 1 garden bed', target: 1 },
      { id: 'serve', kind: 'serve', label: 'Serve 4 customers', target: 4 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 120 gold', target: 120 },
    ],
  },
  {
    id: 3, act: 1, difficulty: 'easy', title: 'First Supply Run',
    storyBeat: 'Push your cart through the grocer and stock up your pantry.',
    minQuality: 52, patienceMultiplier: 1.25, qteSpeedMultiplier: 0.9, missedGardenPenalty: 2.5, goldTarget: 160,
    unlock: 'Unlocks Park Dialogue',
    objectives: [
      { id: 'visit', kind: 'visitGrocer', label: 'Visit the grocery store', target: 1 },
      { id: 'buy', kind: 'buyGrocer', label: 'Purchase 2 ingredients', target: 2 },
      { id: 'serve', kind: 'serve', label: 'Serve 4 customers', target: 4 },
    ],
  },
  {
    id: 4, act: 1, difficulty: 'easy', title: 'Hello, Neighbor',
    storyBeat: 'Wave to strollers in Sakura Park and invite them to your kiosk.',
    minQuality: 55, patienceMultiplier: 1.25, qteSpeedMultiplier: 0.92, missedGardenPenalty: 2.5, goldTarget: 200,
    unlock: 'Unlocks Iced Matcha & Honey Menu',
    objectives: [
      { id: 'recruit', kind: 'recruitPark', label: 'Recruit 3 park guests', target: 3 },
      { id: 'serve', kind: 'serve', label: 'Serve 5 customers', target: 5 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 200 gold', target: 200 },
    ],
  },
  {
    id: 5, act: 1, difficulty: 'easy', title: 'First Full Day',
    storyBeat: 'Tie gardening, shopping, park outreach, and brewing together before sunset.',
    minQuality: 58, patienceMultiplier: 1.2, qteSpeedMultiplier: 0.95, missedGardenPenalty: 2.5, goldTarget: 260,
    unlock: 'Unlocks Café Personalisation',
    objectives: [
      { id: 'harvest', kind: 'harvest', label: 'Harvest 1 garden bed', target: 1 },
      { id: 'buy', kind: 'buyGrocer', label: 'Buy 3 grocer items', target: 3 },
      { id: 'serve', kind: 'serve', label: 'Serve 6 customers', target: 6 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 260 gold', target: 260 },
    ],
  },

  // ACT II · Levels 6–10 (Moderate — "Roots in the Park")
  {
    id: 6, act: 2, difficulty: 'moderate', title: 'Berry Season',
    storyBeat: 'Mina craves fresh Strawberry Matcha Lattes straight from your bed.',
    minQuality: 68, patienceMultiplier: 1.05, qteSpeedMultiplier: 1.0, missedGardenPenalty: 2.5, goldTarget: 360,
    unlock: 'Unlocks Blueberry & Honey Recipes',
    objectives: [
      { id: 'harvest', kind: 'harvest', label: 'Harvest 1 bed', target: 1 },
      { id: 'serve', kind: 'serve', label: 'Serve 7 customers', target: 7 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 360 gold', target: 360 },
    ],
  },
  {
    id: 7, act: 2, difficulty: 'moderate', title: 'The Tea Purist',
    storyBeat: 'Aya inspects your whisking craft — keep quality consistently high.',
    minQuality: 70, patienceMultiplier: 1.0, qteSpeedMultiplier: 1.02, missedGardenPenalty: 2.5, goldTarget: 420,
    unlock: 'Unlocks Seating Upgrades',
    objectives: [
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 5 high-quality drinks (≥70)', target: 5 },
      { id: 'serve', kind: 'serve', label: 'Serve 7 customers', target: 7 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 420 gold', target: 420 },
    ],
  },
  {
    id: 8, act: 2, difficulty: 'moderate', title: 'Tight Margins',
    storyBeat: 'Grow more of your own supply to keep wholesale expenses lean.',
    minQuality: 72, patienceMultiplier: 1.0, qteSpeedMultiplier: 1.04, missedGardenPenalty: 2.5, goldTarget: 500,
    unlock: 'Unlocks Medium Café Expansion',
    objectives: [
      { id: 'harvest', kind: 'harvest', label: 'Harvest 2 garden beds', target: 2 },
      { id: 'serve', kind: 'serve', label: 'Serve 8 customers', target: 8 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 500 gold', target: 500 },
    ],
  },
  {
    id: 9, act: 2, difficulty: 'moderate', title: 'Lantern Shift',
    storyBeat: 'Stay open under the park lanterns and welcome evening strollers.',
    minQuality: 74, patienceMultiplier: 0.96, qteSpeedMultiplier: 1.05, missedGardenPenalty: 2.5, goldTarget: 600,
    unlock: "Unlocks Hana's Blog Feature",
    objectives: [
      { id: 'recruit', kind: 'recruitPark', label: 'Recruit 4 evening guests', target: 4 },
      { id: 'serve', kind: 'serve', label: 'Serve 9 customers', target: 9 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 600 gold', target: 600 },
    ],
  },
  {
    id: 10, act: 2, difficulty: 'moderate', title: 'Grand Reopening',
    storyBeat: 'Hana brings a neighborhood crowd to celebrate your growing café.',
    minQuality: 75, patienceMultiplier: 0.95, qteSpeedMultiplier: 1.06, missedGardenPenalty: 2.5, goldTarget: 750,
    unlock: 'Act III Unlock · Bronze Badge',
    objectives: [
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 6 drinks ≥75 quality', target: 6 },
      { id: 'serve', kind: 'serve', label: 'Serve 10 customers', target: 10 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 750 gold', target: 750 },
    ],
  },

  // ACT III · Levels 11–15 (Hard — "The Tea-House Rush")
  {
    id: 11, act: 3, difficulty: 'hard', title: 'Viral Post',
    storyBeat: "Hana's review goes viral — orders arrive back-to-back from dawn.",
    minQuality: 80, patienceMultiplier: 0.85, qteSpeedMultiplier: 1.1, missedGardenPenalty: 10, goldTarget: 950,
    unlock: 'Unlocks 3-Ingredient Specialty Drinks',
    objectives: [
      { id: 'serve', kind: 'serve', label: 'Serve 12 customers', target: 12 },
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 8 drinks ≥80 quality', target: 8 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 950 gold', target: 950 },
    ],
  },
  {
    id: 12, act: 3, difficulty: 'hard', title: 'Drought Warning',
    storyBeat: 'A warm spell stresses all three garden beds — tend them diligently.',
    minQuality: 82, patienceMultiplier: 0.84, qteSpeedMultiplier: 1.12, missedGardenPenalty: 10, goldTarget: 1100,
    unlock: 'Unlocks Artisan Oat & Syrup Orders',
    objectives: [
      { id: 'harvest', kind: 'harvest', label: 'Harvest 3 garden beds', target: 3 },
      { id: 'serve', kind: 'serve', label: 'Serve 11 customers', target: 11 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 1,100 gold', target: 1100 },
    ],
  },
  {
    id: 13, act: 3, difficulty: 'hard', title: 'Pickiest Crowd',
    storyBeat: 'Aya invites her tea club; persuade skeptics in the park and brew cleanly.',
    minQuality: 83, patienceMultiplier: 0.82, qteSpeedMultiplier: 1.14, missedGardenPenalty: 10, goldTarget: 1300,
    unlock: 'Unlocks Large Café Expansion',
    objectives: [
      { id: 'recruit', kind: 'recruitPark', label: 'Recruit 5 park skeptics', target: 5 },
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 8 drinks ≥83 quality', target: 8 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 1,300 gold', target: 1300 },
    ],
  },
  {
    id: 14, act: 3, difficulty: 'hard', title: 'Supply Crunch',
    storyBeat: 'Shelves sell out fast — pack every grocer cart trip strategically.',
    minQuality: 85, patienceMultiplier: 0.8, qteSpeedMultiplier: 1.15, missedGardenPenalty: 10, goldTarget: 1550,
    unlock: 'Unlocks Golden Whisk Prestige',
    objectives: [
      { id: 'buy', kind: 'buyGrocer', label: 'Purchase 10 grocer items', target: 10 },
      { id: 'serve', kind: 'serve', label: 'Serve 14 customers', target: 14 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 1,550 gold', target: 1550 },
    ],
  },
  {
    id: 15, act: 3, difficulty: 'hard', title: 'Moonlit Pavilion',
    storyBeat: 'Host a packed night gala with the full specialty menu.',
    minQuality: 86, patienceMultiplier: 0.78, qteSpeedMultiplier: 1.18, missedGardenPenalty: 10, goldTarget: 1900,
    unlock: 'Act IV Unlock · Silver Master Badge',
    objectives: [
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 12 drinks ≥86 quality', target: 12 },
      { id: 'serve', kind: 'serve', label: 'Serve 15 customers', target: 15 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 1,900 gold', target: 1900 },
    ],
  },

  // ACT IV · Levels 16–20 (Impossible — "Master of the Sakura Pavilion")
  {
    id: 16, act: 4, difficulty: 'impossible', title: 'Zero Waste',
    storyBeat: 'Every single cup counts under a strict zero-waste tea audit.',
    minQuality: 90, patienceMultiplier: 0.72, qteSpeedMultiplier: 1.22, missedGardenPenalty: 25, goldTarget: 2300,
    unlock: 'Master Apron Cosmetic',
    objectives: [
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 16 drinks ≥90 quality', target: 16 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 2,300 gold', target: 2300 },
    ],
  },
  {
    id: 17, act: 4, difficulty: 'impossible', title: "The Critic's Gauntlet",
    storyBeat: 'Spot hidden food critics strolling Sakura Park and win them over.',
    minQuality: 92, patienceMultiplier: 0.7, qteSpeedMultiplier: 1.24, missedGardenPenalty: 25, goldTarget: 2700,
    unlock: "Critic's Plaque Decor",
    objectives: [
      { id: 'recruit', kind: 'recruitPark', label: 'Recruit 3 hidden critics', target: 3 },
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 16 drinks ≥92 quality', target: 16 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 2,700 gold', target: 2700 },
    ],
  },
  {
    id: 18, act: 4, difficulty: 'impossible', title: 'Self-Sustaining',
    storyBeat: 'The grocer is closed for a holiday — survive purely on your garden & pantry.',
    minQuality: 92, patienceMultiplier: 0.68, qteSpeedMultiplier: 1.25, missedGardenPenalty: 25, grocerLocked: true, goldTarget: 3200,
    unlock: 'Heritage Seed Trophy',
    objectives: [
      { id: 'harvest', kind: 'harvest', label: 'Harvest 3 garden beds', target: 3 },
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 18 drinks ≥92 quality', target: 18 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 3,200 gold', target: 3200 },
    ],
  },
  {
    id: 19, act: 4, difficulty: 'impossible', title: 'Dawn to Midnight',
    storyBeat: 'Endure a nonstop double-shift rush from sunrise to moonrise.',
    minQuality: 94, patienceMultiplier: 0.65, qteSpeedMultiplier: 1.28, missedGardenPenalty: 25, goldTarget: 4000,
    unlock: 'Sakura Lantern Set',
    objectives: [
      { id: 'recruit', kind: 'recruitPark', label: 'Recruit 6 park guests', target: 6 },
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 22 drinks ≥94 quality', target: 22 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 4,000 gold', target: 4000 },
    ],
  },
  {
    id: 20, act: 4, difficulty: 'impossible', title: 'Sakura Festival Grand Service',
    storyBeat: 'Sora crowns the park’s Grand Tea Master in the ultimate festival service.',
    minQuality: 95, patienceMultiplier: 0.62, qteSpeedMultiplier: 1.32, missedGardenPenalty: 25, goldTarget: 5500,
    unlock: 'Grand Master Crown & Endless Cozy Mode',
    objectives: [
      { id: 'perfect', kind: 'perfectServe', label: 'Serve 25 drinks ≥95 quality', target: 25 },
      { id: 'gold', kind: 'earnGold', label: 'Earn 5,500 gold', target: 5500 },
    ],
  },
]

export function getLevel(id: number): LevelDef {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0]
}

export type DialogueChoice = {
  tone: 'passive' | 'balanced' | 'pushy'
  text: string
  reply: string
  recruited: boolean
}

export type ParkDialogue = {
  speaker: string
  prompt: string
  choices: DialogueChoice[]
}

export const PARK_DIALOGUES: ParkDialogue[] = [
  {
    speaker: 'Mina',
    prompt: "I'm looking for somewhere nice to relax this afternoon.",
    choices: [
      { tone: 'passive', text: 'Oh, okay. Enjoy your afternoon!', reply: 'Thanks! Maybe I’ll just keep walking.', recruited: false },
      { tone: 'balanced', text: 'I run a little matcha café right by the blossoms — stop by anytime!', reply: 'Oh that sounds lovely! I’ll head over right now.', recruited: true },
      { tone: 'pushy', text: 'You definitely need to visit my café. Come with me now!', reply: 'Whoa, no thanks — I just wanted a quiet stroll.', recruited: false },
    ],
  },
  {
    speaker: 'Kenji',
    prompt: 'Whew, that walk across the bridge really worked up a thirst.',
    choices: [
      { tone: 'passive', text: 'The breeze by the river is nice, isn’t it?', reply: 'Yeah, super peaceful. Catch you later!', recruited: false },
      { tone: 'balanced', text: 'We just whisked a fresh batch of iced matcha if you’d like a cup!', reply: 'Say no more — iced matcha sounds incredible!', recruited: true },
      { tone: 'pushy', text: 'Buy two drinks from my kiosk, it’s the best deal in town!', reply: 'Haha, maybe another day. Bit too intense for me.', recruited: false },
    ],
  },
  {
    speaker: 'Hana',
    prompt: 'I’m scouting cozy hidden spots in Sakura Park for my tea blog!',
    choices: [
      { tone: 'passive', text: 'Good luck with your article!', reply: 'Thank you! Let me know if you spot any cute cafés.', recruited: false },
      { tone: 'balanced', text: 'We grow our own strawberries and whisk ceremonial matcha right over there.', reply: 'Home-grown berries?! I HAVE to try it and feature you!', recruited: true },
      { tone: 'pushy', text: 'Write a 5-star review about my café right now!', reply: 'Yikes, I only review places that feel welcoming.', recruited: false },
    ],
  },
  {
    speaker: 'Aya',
    prompt: 'Most cafés rush their whisking. I rarely find proper microfoam anymore.',
    choices: [
      { tone: 'passive', text: 'Yeah, good tea is hard to find.', reply: 'Truly. Have a pleasant day.', recruited: false },
      { tone: 'balanced', text: 'We sift every scoop by hand — I’d be honored if you tasted a bowl.', reply: 'Hand-sifted? Now you have my full attention. Lead the way.', recruited: true },
      { tone: 'pushy', text: 'Trust me, mine is way better than anywhere else!', reply: 'Boasting rarely pairs well with good tea. Goodbye.', recruited: false },
    ],
  },
]
