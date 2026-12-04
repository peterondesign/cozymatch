export type GardenPlantId = 'strawberry' | 'matcha' | 'honey' | 'blueberry' | 'peach' | 'tea'

export type MaintenanceAction = {
  id: string
  /** Primary button label, e.g. "Water". */
  verb: string
  /** Activity history wording, e.g. "Watered". */
  done: string
}

export type GardenPlantDef = {
  id: GardenPlantId
  name: string
  icon: string
  /** Grocer pantry key that receives harvested items, so they show up in the shop inventory. */
  pantryId: string
  rewardName: string
  harvestYield: number
  /** Supporting message while maintenance is due, e.g. "Your plant needs watering". */
  needs: string
  /** Fills "Missed {missed}." in the activity log. */
  missed: string
  /** The first action is the primary button; the rest appear as secondary chips. */
  maintenance: MaintenanceAction[]
}

export const GARDEN_PLANTS: GardenPlantDef[] = [
  {
    id: 'strawberry', name: 'Strawberries', icon: '🍓', pantryId: 'strawberry', rewardName: 'strawberries', harvestYield: 5,
    needs: 'Your plant needs watering', missed: 'watering',
    maintenance: [
      { id: 'water', verb: 'Water', done: 'Watered' },
      { id: 'fertilise', verb: 'Fertilise', done: 'Fertilised' },
      { id: 'weeds', verb: 'Remove weeds', done: 'Removed weeds' },
    ],
  },
  {
    id: 'matcha', name: 'Matcha', icon: '🍃', pantryId: 'tea', rewardName: 'matcha leaves', harvestYield: 5,
    needs: 'Your matcha needs watering', missed: 'watering',
    maintenance: [
      { id: 'water', verb: 'Water', done: 'Watered' },
      { id: 'prune', verb: 'Prune', done: 'Pruned' },
      { id: 'fertilise', verb: 'Fertilise', done: 'Fertilised' },
    ],
  },
  {
    id: 'honey', name: 'Honey', icon: '🍯', pantryId: 'honey', rewardName: 'honey', harvestYield: 5,
    needs: 'Your hive needs inspecting', missed: 'hive inspection',
    maintenance: [
      { id: 'inspect', verb: 'Inspect hive', done: 'Inspected hive' },
      { id: 'maintain', verb: 'Maintain hive', done: 'Maintained hive' },
    ],
  },
  {
    id: 'blueberry', name: 'Blueberries', icon: '🫐', pantryId: 'blueberry', rewardName: 'blueberries', harvestYield: 5,
    needs: 'Your blueberry bush needs watering', missed: 'watering',
    maintenance: [
      { id: 'water', verb: 'Water', done: 'Watered' },
      { id: 'fertilise', verb: 'Fertilise', done: 'Fertilised' },
      { id: 'weeds', verb: 'Remove weeds', done: 'Removed weeds' },
    ],
  },
  {
    id: 'peach', name: 'Peaches', icon: '🍑', pantryId: 'peach', rewardName: 'peaches', harvestYield: 5,
    needs: 'Your peach sapling needs watering', missed: 'watering',
    maintenance: [
      { id: 'water', verb: 'Water', done: 'Watered' },
      { id: 'prune', verb: 'Prune', done: 'Pruned' },
      { id: 'fertilise', verb: 'Fertilise', done: 'Fertilised' },
    ],
  },
  {
    id: 'tea', name: 'Tea Leaves', icon: '🌿', pantryId: 'tea', rewardName: 'green tea leaves', harvestYield: 5,
    needs: 'Your tea leaves need misting', missed: 'misting',
    maintenance: [
      { id: 'water', verb: 'Water', done: 'Watered' },
      { id: 'prune', verb: 'Prune', done: 'Pruned' },
      { id: 'fertilise', verb: 'Fertilise', done: 'Fertilised' },
    ],
  },
]

export const GARDEN_STAGES = ['Sprouting', 'Leafy', 'Budding', 'Flowering', 'Ready'] as const

export const stageIndex = (growth: number) => Math.min(GARDEN_STAGES.length - 1, Math.floor(growth / 25))

// Asset slots: the backdrop is /assets/garden/background.webp (CSS in garden.css) and each stage is
// /assets/garden/<plant id>/stage-<0-4>.webp. Missing files fall back to placeholder art.
export const plantStageUrl = (id: GardenPlantId, stage: number) => `/assets/garden/${id}/stage-${stage}.webp`
