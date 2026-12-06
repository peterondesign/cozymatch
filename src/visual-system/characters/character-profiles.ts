import type { HairStyle } from './character-hair'

/**
 * The cast. Every character is a combination of shared parts (hair shell, top, accessories) on the
 * same skeleton, so a new character is data rather than new geometry.
 */
export type TopStyle = 'sweater' | 'hoodie' | 'open-jacket' | 'tee' | 'cardigan' | 'knit'

export interface CharacterPalette {
  skin: string
  hair: string
  eyebrows: string
  top: string
  /** Collar, cuffs, undershirt or knit pattern */
  topAccent: string
  bottom: string
  shoes: string
  shoeSole: string
  /** Bags, apron, glasses frames */
  accessory: string
  accessoryDark: string
  mouth?: string
  blush?: string
}

export interface CharacterProfile {
  id: string
  name: string
  description: string
  headScale: number
  bodyScale: number
  hair: HairStyle
  top: TopStyle
  palette: CharacterPalette
  /** Hood up over the hair */
  hood?: boolean
  /** A bun on top, or swept to one side */
  bun?: boolean | 'side'
  longHair?: number
  beard?: boolean
  glasses?: 'round' | 'sun'
  bag?: 'crossbody' | 'backpack' | 'tote'
  apron?: boolean
  /** Elders stand a little lower, lean slightly forward and walk a touch slower */
  age?: 'young' | 'adult' | 'elder'
  /** Overall height multiplier */
  height?: number
}

const WHITE_SNEAKERS = { shoes: '#f3f0ea', shoeSole: '#dcd7cd' }

export const CHARACTER_PROFILES: CharacterProfile[] = [
  // The player's own Matcha Owner; park and café guests use the rest of the cast
  {
    id: 'matcha-owner',
    name: 'You',
    description: 'Chestnut side bun, cream shirt and the olive café apron',
    headScale: 1,
    bodyScale: 0.98,
    hair: 'swept-up',
    bun: 'side',
    top: 'tee',
    apron: true,
    palette: { skin: '#f4c4a2', hair: '#7b4c32', eyebrows: '#6b4029', top: '#f3e0d0', topAccent: '#e8d2bd', bottom: '#cca064', shoes: '#f4e3d9', shoeSole: '#e2d0c6', accessory: '#556d43', accessoryDark: '#3f5332', mouth: '#c86058' },
  },
  {
    id: 'woman-brown-hair',
    name: 'Mia',
    description: 'Wavy auburn bob, denim-blue sweater and a canvas crossbody bag',
    headScale: 1,
    bodyScale: 1,
    hair: 'wavy-bob',
    top: 'sweater',
    bag: 'crossbody',
    palette: { skin: '#f3c2a4', hair: '#a9653e', eyebrows: '#7d472a', top: '#587490', topAccent: '#4c657e', bottom: '#c99c54', ...WHITE_SNEAKERS, accessory: '#ebdec7', accessoryDark: '#c9b698' },
  },
  {
    id: 'man-glasses',
    name: 'Leo',
    description: 'Tousled brown hair, round glasses, olive sweater and a daypack',
    headScale: 1,
    bodyScale: 1.02,
    hair: 'short-tousled',
    top: 'sweater',
    glasses: 'round',
    bag: 'backpack',
    palette: { skin: '#f2c1a2', hair: '#6b4731', eyebrows: '#563826', top: '#52624e', topAccent: '#efe9dc', bottom: '#b7956c', ...WHITE_SNEAKERS, accessory: '#eae0cc', accessoryDark: '#332a26' },
  },
  {
    id: 'woman-hoodie',
    name: 'Sora',
    description: 'Oat hoodie with the hood up and rose joggers',
    headScale: 0.99,
    bodyScale: 1.02,
    hair: 'swept-up',
    top: 'hoodie',
    hood: true,
    palette: { skin: '#f3c2a4', hair: '#b47445', eyebrows: '#8a5530', top: '#beab96', topAccent: '#e8dfd4', bottom: '#ca9ca9', ...WHITE_SNEAKERS, accessory: '#ebe2d6', accessoryDark: '#9c8a78' },
  },
  {
    id: 'man-beard',
    name: 'Theo',
    description: 'Full beard, sunglasses and an open charcoal jacket',
    headScale: 1,
    bodyScale: 1.03,
    hair: 'short-full',
    top: 'open-jacket',
    beard: true,
    glasses: 'sun',
    palette: { skin: '#efc0a2', hair: '#4d3528', eyebrows: '#452f23', top: '#383431', topAccent: '#efe9dd', bottom: '#bba790', shoes: '#b19d86', shoeSole: '#8f7d69', accessory: '#252221', accessoryDark: '#1b1919' },
  },
  {
    id: 'woman-bun',
    name: 'Ellie',
    description: 'Golden high bun, cornflower tee and a linen apron',
    headScale: 0.99,
    bodyScale: 0.98,
    hair: 'swept-up',
    bun: true,
    top: 'tee',
    apron: true,
    palette: { skin: '#f5c5a8', hair: '#e2bf7a', eyebrows: '#bfa062', top: '#798da9', topAccent: '#6b7f9b', bottom: '#697d99', ...WHITE_SNEAKERS, accessory: '#f1e7d5', accessoryDark: '#d9ccb6' },
  },
  {
    id: 'grandma-cardigan',
    name: 'Grace',
    description: 'Short natural silver hair and a marigold cardigan over a cream blouse',
    headScale: 1,
    bodyScale: 1.08,
    hair: 'coily-crop',
    top: 'cardigan',
    age: 'elder',
    height: 0.95,
    palette: { skin: '#7a4a32', hair: '#d9d5cd', eyebrows: '#bdb6aa', top: '#e0a23c', topAccent: '#f3ead9', bottom: '#6d4f6e', shoes: '#8b5a3c', shoeSole: '#5f3e2b', accessory: '#c75b4a', accessoryDark: '#3a2a24', mouth: '#8a4a3c', blush: '#a2594a' },
  },
  {
    id: 'young-man-side-part',
    name: 'Kenji',
    description: 'Side-parted black hair, white tee under a light denim overshirt',
    headScale: 1,
    bodyScale: 0.98,
    hair: 'side-part',
    top: 'open-jacket',
    age: 'young',
    palette: { skin: '#eac39f', hair: '#231d1c', eyebrows: '#2a211e', top: '#8fa9c4', topAccent: '#f7f4ee', bottom: '#2f3136', ...WHITE_SNEAKERS, accessory: '#e9e2d4', accessoryDark: '#262422' },
  },
  {
    id: 'woman-long-hair',
    name: 'Priya',
    description: 'Long dark hair, terracotta tunic sweater and a leather shoulder bag',
    headScale: 1,
    bodyScale: 1.04,
    hair: 'long-straight',
    longHair: 0.34,
    top: 'sweater',
    bag: 'tote',
    palette: { skin: '#b07a55', hair: '#261a15', eyebrows: '#2c1d16', top: '#c06a48', topAccent: '#a95a3c', bottom: '#5f6b4c', shoes: '#efe7d8', shoeSole: '#cfc4b0', accessory: '#8a5a37', accessoryDark: '#5e3b23', mouth: '#a45e50', blush: '#c8806a' },
  },
  {
    id: 'grandpa-knit',
    name: 'Arthur',
    description: 'Silver hair, round reading glasses and a Fair Isle knitted sweater',
    headScale: 1,
    bodyScale: 1.04,
    hair: 'receding',
    top: 'knit',
    glasses: 'round',
    age: 'elder',
    height: 0.96,
    palette: { skin: '#efc8ae', hair: '#dcd8d0', eyebrows: '#c9c3b8', top: '#3f5e6e', topAccent: '#efe6d2', bottom: '#8a6a4c', shoes: '#5a3f2e', shoeSole: '#3e2b20', accessory: '#e6dccb', accessoryDark: '#4a3a2e' },
  },
  {
    id: 'young-man-high-top',
    name: 'Malik',
    description: 'Textured high-top, mustard hoodie, grey joggers and a daypack',
    headScale: 1,
    bodyScale: 1.03,
    hair: 'high-top',
    top: 'hoodie',
    bag: 'backpack',
    age: 'young',
    height: 1.03,
    palette: { skin: '#5c3a28', hair: '#1d1714', eyebrows: '#1f1714', top: '#d9a441', topAccent: '#f2e6c9', bottom: '#8d9094', ...WHITE_SNEAKERS, accessory: '#3f5b4c', accessoryDark: '#2a3d33', mouth: '#7a3f33', blush: '#7f4433' },
  },
]

/** Everyone except the player: park visitors and café guests are drawn from these. */
export const GUEST_PROFILES = CHARACTER_PROFILES.filter(profile => profile.id !== 'matcha-owner')
