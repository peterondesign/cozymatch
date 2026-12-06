import { grocerCatalog } from '../grocerCatalog'
import { playableScenePath, sceneFromRoute } from './core/sceneRegistry'

export const CONTACT_US_URL = 'https://tally.so/r/810XRA'

export type SceneId = 'park' | 'grocer' | 'cafe' | 'garden'

export type GameEventType =
  | 'visit_grocer'
  | 'purchase_items'
  | 'serve_customer'
  | 'excellent_order'
  | 'visit_garden'
  | 'maintain_garden'
  | 'harvest_garden'
  | 'buy_upgrade'
  | 'earn_gold'

export type LevelObjective = {
  id: string
  label: string
  eventType: GameEventType
  target: number
}

export type LevelDef = {
  level: number
  title: string
  subtitle: string
  rewardGold: number
  recommendedScene: SceneId
  objectives: LevelObjective[]
}

export const LEVELS: LevelDef[] = [
  {
    level: 1,
    title: 'First Whisk',
    subtitle: 'Stock your pantry and greet your first guests',
    rewardGold: 100,
    recommendedScene: 'grocer',
    objectives: [
      { id: 'visit_grocer', label: 'Visit the grocery store', eventType: 'visit_grocer', target: 1 },
      { id: 'buy_items', label: 'Purchase ingredients', eventType: 'purchase_items', target: 1 },
      { id: 'serve_2', label: 'Serve two customers', eventType: 'serve_customer', target: 2 },
    ],
  },
  {
    level: 2,
    title: 'Garden Sprouts',
    subtitle: 'Grow fresh tea leaves and berries outside',
    rewardGold: 140,
    recommendedScene: 'garden',
    objectives: [
      { id: 'visit_garden', label: 'Visit the matcha garden', eventType: 'visit_garden', target: 1 },
      { id: 'tend_1', label: 'Tend a garden plant', eventType: 'maintain_garden', target: 1 },
      { id: 'serve_3', label: 'Serve three customers', eventType: 'serve_customer', target: 3 },
    ],
  },
  {
    level: 3,
    title: 'Morning Rush',
    subtitle: 'Keep the counter stocked and guests smiling',
    rewardGold: 180,
    recommendedScene: 'cafe',
    objectives: [
      { id: 'visit_grocer', label: 'Visit the grocery store', eventType: 'visit_grocer', target: 1 },
      { id: 'buy_3', label: 'Purchase ingredients', eventType: 'purchase_items', target: 3 },
      { id: 'serve_4', label: 'Serve four customers', eventType: 'serve_customer', target: 4 },
    ],
  },
  {
    level: 4,
    title: 'Cozy Glow',
    subtitle: 'Personalise your café and craft great drinks',
    rewardGold: 220,
    recommendedScene: 'cafe',
    objectives: [
      { id: 'upgrade_1', label: 'Purchase a café upgrade', eventType: 'buy_upgrade', target: 1 },
      { id: 'excellent_1', label: 'Serve an excellent drink', eventType: 'excellent_order', target: 1 },
      { id: 'serve_5', label: 'Serve five customers', eventType: 'serve_customer', target: 5 },
    ],
  },
  {
    level: 5,
    title: 'Harvest Festival',
    subtitle: 'Bring home-grown ingredients to the counter',
    rewardGold: 260,
    recommendedScene: 'garden',
    objectives: [
      { id: 'harvest_1', label: 'Harvest from the garden', eventType: 'harvest_garden', target: 1 },
      { id: 'buy_5', label: 'Purchase five ingredients', eventType: 'purchase_items', target: 5 },
      { id: 'serve_6', label: 'Serve six customers', eventType: 'serve_customer', target: 6 },
    ],
  },
  {
    level: 6,
    title: 'Tea House Expansion',
    subtitle: 'Grow your café reputation across the park',
    rewardGold: 320,
    recommendedScene: 'cafe',
    objectives: [
      { id: 'upgrade_2', label: 'Unlock another café upgrade', eventType: 'buy_upgrade', target: 1 },
      { id: 'excellent_2', label: 'Serve two excellent drinks', eventType: 'excellent_order', target: 2 },
      { id: 'earn_250', label: 'Earn 250 gold at the counter', eventType: 'earn_gold', target: 250 },
    ],
  },
  {
    level: 7,
    title: 'Matcha Connoisseur',
    subtitle: 'Master smooth foams and layered pours',
    rewardGold: 380,
    recommendedScene: 'cafe',
    objectives: [
      { id: 'excellent_3', label: 'Serve three excellent drinks', eventType: 'excellent_order', target: 3 },
      { id: 'tend_3', label: 'Tend garden plants three times', eventType: 'maintain_garden', target: 3 },
      { id: 'serve_8', label: 'Serve eight customers', eventType: 'serve_customer', target: 8 },
    ],
  },
  {
    level: 8,
    title: 'Sakura Season',
    subtitle: 'Welcome a bustling spring crowd',
    rewardGold: 450,
    recommendedScene: 'cafe',
    objectives: [
      { id: 'buy_8', label: 'Purchase eight ingredients', eventType: 'purchase_items', target: 8 },
      { id: 'earn_450', label: 'Earn 450 gold at the counter', eventType: 'earn_gold', target: 450 },
      { id: 'serve_10', label: 'Serve ten customers', eventType: 'serve_customer', target: 10 },
    ],
  },
  {
    level: 9,
    title: 'Grand Matcha Master',
    subtitle: 'The coziest tea house in town',
    rewardGold: 600,
    recommendedScene: 'cafe',
    objectives: [
      { id: 'upgrade_3', label: 'Purchase a café upgrade', eventType: 'buy_upgrade', target: 1 },
      { id: 'excellent_5', label: 'Serve five excellent drinks', eventType: 'excellent_order', target: 5 },
      { id: 'earn_700', label: 'Earn 700 gold at the counter', eventType: 'earn_gold', target: 700 },
    ],
  },
]

export function getLevelDef(level: number): LevelDef {
  return LEVELS.find(l => l.level === level) ?? LEVELS[0]
}

export type AvatarOption = {
  id: string
  label: string
  src: string
}

export const AVATARS: AvatarOption[] = Array.from({ length: 20 }, (_, i) => ({
  id: `avatar-${i + 1}`,
  label: `Barista ${i + 1}`,
  src: `/assets/avatars/avatar-${i + 1}.png`,
}))

export function avatarSrc(avatarId: string): string {
  const found = AVATARS.find(a => a.id === avatarId)
  return found ? found.src : AVATARS[0].src
}

export type StockLevel = 'well' | 'moderate' | 'low' | 'empty'

export type StockInfo = {
  level: StockLevel
  label: string
  percent: number
}

export function getStockInfo(quantity: number): StockInfo {
  const qty = Math.max(0, Math.floor(quantity))
  const percent = qty === 0 ? 0 : Math.min(100, Math.round((qty / 20) * 100))
  if (qty >= 20) return { level: 'well', label: 'Well stocked', percent: 100 }
  if (qty >= 4) return { level: 'moderate', label: 'Moderate stock', percent }
  if (qty >= 1) return { level: 'low', label: 'Low stock', percent: Math.max(8, percent) }
  return { level: 'empty', label: 'Out of stock', percent: 0 }
}

export const INVENTORY_CATALOG = grocerCatalog.map(item => ({
  id: item.id,
  name: item.name,
  icon: item.icon,
  color: item.color,
  price: item.price,
}))

export type UpgradeCategory = 'size' | 'exterior' | 'interior' | 'seating' | 'lighting' | 'greenery'

export type CafeUpgrade = {
  id: string
  category: UpgradeCategory
  name: string
  subtitle: string
  price: number
  previewKind:
    | 'small-cafe'
    | 'medium-cafe'
    | 'large-cafe'
    | 'stools'
    | 'oak-tables'
    | 'sakura-booths'
    | 'lanterns'
    | 'fairy-lights'
    | 'chandelier'
    | 'matcha-ferns'
    | 'hanging-ivy'
    | 'sakura-bonsai'
    | 'interior-toy'
    | 'interior-lanterns'
    | 'interior-flower'
    | 'interior-fern'
    | 'exterior-ferns'
    | 'chandelier-interior'
    | 'bonsai-interior'
    /** Shown only through its rendered thumbnail */
    | 'decor'
}

export const CAFE_UPGRADES: CafeUpgrade[] = [
  // Café size
  {
    id: 'size_small',
    category: 'size',
    name: 'Small café',
    subtitle: 'Starting café · cozy cedar counter',
    price: 0,
    previewKind: 'small-cafe',
  },
  {
    id: 'size_medium',
    category: 'size',
    name: 'Medium café',
    subtitle: 'First expansion · wide oak bar & tea shelf',
    price: 350,
    previewKind: 'medium-cafe',
  },
  {
    id: 'size_large',
    category: 'size',
    name: 'Large café',
    subtitle: 'Final expansion · grand tea house & display alcove',
    price: 850,
    previewKind: 'large-cafe',
  },
  // Exterior
  {
    id: 'exterior_oak',
    category: 'exterior',
    name: 'Oak Café Tables',
    subtitle: 'Round oak tables and chairs on the forecourt',
    price: 260,
    previewKind: 'oak-tables',
  },
  {
    id: 'exterior_sakura',
    category: 'exterior',
    name: 'Sakura Patio Booths',
    subtitle: 'Cushioned benches under a cherry tree',
    price: 450,
    previewKind: 'sakura-booths',
  },
  // Interior
  {
    id: 'interior_toy',
    category: 'interior',
    name: 'Lucky Cat Toy',
    subtitle: 'A tiny welcoming detail for the counter',
    price: 90,
    previewKind: 'interior-toy',
  },
  {
    id: 'interior_lanterns',
    category: 'interior',
    name: 'Warm Paper Lanterns',
    subtitle: 'Extra glowing washi lanterns overhead',
    price: 140,
    previewKind: 'interior-lanterns',
  },
  {
    id: 'interior_flower',
    category: 'interior',
    name: 'Cherry Blossom Branch',
    subtitle: 'A flowering sprig arching over the counter',
    price: 90,
    previewKind: 'interior-flower',
  },
  {
    id: 'interior_fern',
    category: 'interior',
    name: 'Potted Matcha Ferns',
    subtitle: 'A terracotta pot of soft fronds on the counter',
    price: 110,
    previewKind: 'interior-fern',
  },
  {
    id: 'exterior_fairy',
    category: 'exterior',
    name: 'Fairy String Lights',
    subtitle: 'Golden bulbs draped along the canopy beam',
    price: 280,
    previewKind: 'fairy-lights',
  },
  {
    id: 'exterior_chandelier',
    category: 'interior',
    name: 'Golden Tea Chandelier',
    subtitle: 'A brass ring of amber lanterns over the counter',
    price: 480,
    previewKind: 'chandelier-interior',
  },
  {
    id: 'exterior_ferns',
    category: 'exterior',
    name: 'Frontage Fern Planters',
    subtitle: 'Tall planters flanking the order window',
    price: 160,
    previewKind: 'exterior-ferns',
  },
  {
    id: 'exterior_ivy',
    category: 'exterior',
    name: 'Hanging Ivy',
    subtitle: 'Trailing vines along the posts and canopy',
    price: 240,
    previewKind: 'hanging-ivy',
  },
  {
    id: 'exterior_bonsai',
    category: 'interior',
    name: 'Blooming Sakura Bonsai',
    subtitle: 'A sculpted miniature cherry tree for the counter',
    price: 420,
    previewKind: 'bonsai-interior',
  },
  // More interior
  { id: 'interior_shelf', category: 'interior', name: 'Tea Tin Shelf', subtitle: 'A cedar shelf of tea tins on the stall post', price: 150, previewKind: 'decor' },
  { id: 'interior_tray', category: 'interior', name: 'Lacquer Serving Tray', subtitle: 'Three cups and a little teapot, ready to pour', price: 130, previewKind: 'decor' },
  { id: 'interior_chawan_set', category: 'interior', name: 'Premium Chawan Set', subtitle: 'Stacked tea bowls, a caddy and a bamboo scoop', price: 220, previewKind: 'decor' },
  { id: 'interior_table_lantern', category: 'interior', name: 'Andon Table Lantern', subtitle: 'A softly glowing paper lantern for the counter', price: 160, previewKind: 'decor' },
  { id: 'interior_mat_premium', category: 'interior', name: 'Indigo-Bordered Prep Mat', subtitle: 'A tatami-weave mat with a woven indigo edge', price: 180, previewKind: 'decor' },
  // More exterior
  { id: 'exterior_baskets', category: 'exterior', name: 'Hanging Flower Baskets', subtitle: 'Overflowing baskets on either side of the canopy', price: 200, previewKind: 'decor' },
  { id: 'exterior_sign', category: 'exterior', name: 'Wooden Hanging Sign', subtitle: 'An oak sign with the leaf mark for passers-by', price: 170, previewKind: 'decor' },
  { id: 'exterior_post_lanterns', category: 'exterior', name: 'Path Lanterns', subtitle: 'Two glowing lantern posts welcoming guests', price: 240, previewKind: 'decor' },
  { id: 'exterior_awning_rose', category: 'exterior', name: 'Rose Awning & Noren', subtitle: 'Recolours the awning and the noren in dusty rose', price: 300, previewKind: 'decor' },
  {
    id: 'seating_stools',
    category: 'seating',
    name: 'Bamboo Stools',
    subtitle: 'Warm woven counter stools for guests',
    price: 120,
    previewKind: 'stools',
  },
  {
    id: 'seating_oak',
    category: 'seating',
    name: 'Oak Café Tables',
    subtitle: 'Garden-view wooden tables & chairs',
    price: 260,
    previewKind: 'oak-tables',
  },
  {
    id: 'seating_sakura',
    category: 'seating',
    name: 'Sakura Patio Booths',
    subtitle: 'Cushioned blossom-shaded benches',
    price: 450,
    previewKind: 'sakura-booths',
  },
  // Lighting
  {
    id: 'lighting_lanterns',
    category: 'lighting',
    name: 'Warm Paper Lanterns',
    subtitle: 'Extra glowing washi lanterns overhead',
    price: 140,
    previewKind: 'lanterns',
  },
  {
    id: 'lighting_fairy',
    category: 'lighting',
    name: 'Fairy String Lights',
    subtitle: 'Golden draped bulbs across the window beam',
    price: 280,
    previewKind: 'fairy-lights',
  },
  {
    id: 'lighting_chandelier',
    category: 'lighting',
    name: 'Golden Tea Chandelier',
    subtitle: 'Handcrafted brass & amber lantern cluster',
    price: 480,
    previewKind: 'chandelier',
  },
  // Greenery
  {
    id: 'greenery_fern',
    category: 'greenery',
    name: 'Potted Matcha Ferns',
    subtitle: 'Ceramic planters framing the sill',
    price: 110,
    previewKind: 'matcha-ferns',
  },
  {
    id: 'greenery_ivy',
    category: 'greenery',
    name: 'Hanging Ivy & Ferns',
    subtitle: 'Trailing botanical vines along the rafters',
    price: 240,
    previewKind: 'hanging-ivy',
  },
  {
    id: 'greenery_bonsai',
    category: 'greenery',
    name: 'Blooming Sakura Bonsai',
    subtitle: 'Sculpted miniature cherry tree centerpiece',
    price: 420,
    previewKind: 'sakura-bonsai',
  },
]

export const RIVAL_LEADERBOARD_PLAYERS = [
  { id: 'npc-mochi', displayName: 'MatchaMochi', avatarId: 'avatar-4', level: 8, gold24h: 640, gold7d: 2450 },
  { id: 'npc-honey', displayName: 'HoneyLeaf', avatarId: 'avatar-9', level: 7, gold24h: 520, gold7d: 2100 },
  { id: 'npc-bean', displayName: 'CozyBean', avatarId: 'avatar-14', level: 6, gold24h: 430, gold7d: 1850 },
  { id: 'npc-whisk', displayName: 'LittleWhisk', avatarId: 'avatar-2', level: 5, gold24h: 310, gold7d: 1420 },
  { id: 'npc-yuzu', displayName: 'YuzuCloud', avatarId: 'avatar-17', level: 4, gold24h: 220, gold7d: 980 },
]

const CODE_WORDS_A = [
  'MATCHA', 'SENCHA', 'HOJICHA', 'GENMAI', 'YUZU', 'SAKURA', 'BAMBOO', 'CHASEN',
  'MOCHI', 'BENTO', 'MISO', 'KUMO', 'SORA', 'HANA', 'KAZE', 'MORI',
]

const CODE_WORDS_B = [
  'WHISK', 'LEAF', 'FOAM', 'BREW', 'LATTE', 'PETAL', 'HONEY', 'STEAM',
  'CUP', 'GROVE', 'CREAM', 'SPARK', 'MIST', 'GLOW', 'BLOOM', 'DRIFT',
]

// Crockford-like unambiguous alphabet (no 0/O/1/I/L)
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return bytes
}

/**
 * Generates a whimsical yet high-entropy recovery code, e.g. MATCHA-MOCHI-8K4P-Q7R2.
 * Uses 2 curated tea words (~8 bits) + 8 cryptographically random Crockford chars (~40 bits) = ~48 bits entropy.
 */
export function generateRecoveryCode(): string {
  const bytes = randomBytes(10)
  const w1 = CODE_WORDS_A[bytes[0] % CODE_WORDS_A.length]
  const w2 = CODE_WORDS_B[bytes[1] % CODE_WORDS_B.length]
  let part1 = ''
  let part2 = ''
  for (let i = 0; i < 4; i++) part1 += CODE_ALPHABET[bytes[2 + i] % CODE_ALPHABET.length]
  for (let i = 0; i < 4; i++) part2 += CODE_ALPHABET[bytes[6 + i] % CODE_ALPHABET.length]
  return `${w1}-${w2}-${part1}-${part2}`
}

export function normalizeRecoveryCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '')
}

export async function hashRecoveryCode(code: string): Promise<string> {
  const normalized = normalizeRecoveryCode(code)
  const encoder = new TextEncoder()
  const data = encoder.encode(`cozymatch:v1:${normalized}`)
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Fallback deterministic 64-hex hash if WebCrypto subtle is unavailable in a test context
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < data.length; i++) {
    h1 ^= data[i]
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= data[i] + i
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  const chunk = (n: number) => (n >>> 0).toString(16).padStart(8, '0')
  return `${chunk(h1)}${chunk(h2)}${chunk(h1 ^ 0x5a5a5a5a)}${chunk(h2 ^ 0xa5a5a5a5)}${chunk(h1 + h2)}${chunk(h1 - h2)}${chunk(h1 * 3)}${chunk(h2 * 7)}`
}

export function formatInGameTime(totalMinutes: number): string {
  const wrapped = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440
  const hours24 = Math.floor(wrapped / 60)
  const mins = wrapped % 60
  const period = hours24 >= 12 ? 'PM' : 'AM'
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12
  return `${hours12}:${mins.toString().padStart(2, '0')} ${period}`
}

export function scenePath(scene: SceneId): string {
  return playableScenePath(scene)
}

export function sceneFromPath(pathname: string): SceneId {
  return sceneFromRoute(pathname)
}
