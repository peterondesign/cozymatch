import { createContext, useContext } from 'react'

export type CharacterLook = 'clay' | 'colour'

export type MaterialRole =
  | 'skin'
  | 'hair'
  | 'eyes'
  | 'eyebrows'
  | 'mouth'
  | 'top'
  | 'topAccent'
  | 'bottom'
  | 'shoes'
  | 'shoeSole'
  | 'accessory'
  | 'accessoryDark'
  | 'backdrop'

type Spec = { color: string; roughness: number; metalness?: number }

const CLAY_PALETTE: Record<MaterialRole, Spec> = {
  skin: { color: '#cfcfcf', roughness: 0.62 },
  hair: { color: '#868686', roughness: 0.68 },
  eyes: { color: '#242424', roughness: 0.25 },
  eyebrows: { color: '#6b6b6b', roughness: 0.72 },
  mouth: { color: '#7d7d7d', roughness: 0.65 },
  top: { color: '#949494', roughness: 0.76 },
  topAccent: { color: '#b4b4b4', roughness: 0.72 },
  bottom: { color: '#bebebe', roughness: 0.78 },
  shoes: { color: '#c8c8c8', roughness: 0.68 },
  shoeSole: { color: '#a2a2a2', roughness: 0.80 },
  accessory: { color: '#cccccc', roughness: 0.68 },
  accessoryDark: { color: '#525252', roughness: 0.45 },
  backdrop: { color: '#ededed', roughness: 1.0 },
}

const CHARACTER_COLOR_PALETTES: Record<string, Record<MaterialRole, Spec>> = {
  'woman-brown-hair': {
    skin: { color: '#f3c2a4', roughness: 0.56 },
    hair: { color: '#a9653e', roughness: 0.64 },
    eyes: { color: '#261e1b', roughness: 0.22 },
    eyebrows: { color: '#7d472a', roughness: 0.70 },
    mouth: { color: '#cc7b6f', roughness: 0.58 },
    top: { color: '#587490', roughness: 0.76 },
    topAccent: { color: '#4c657e', roughness: 0.78 },
    bottom: { color: '#c99c54', roughness: 0.78 },
    shoes: { color: '#f3f0ea', roughness: 0.65 },
    shoeSole: { color: '#dcd7cd', roughness: 0.80 },
    accessory: { color: '#ebdec7', roughness: 0.72 },
    accessoryDark: { color: '#c9b698', roughness: 0.74 },
    backdrop: { color: '#f0e2cb', roughness: 1.0 },
  },
  'man-glasses': {
    skin: { color: '#f2c1a2', roughness: 0.56 },
    hair: { color: '#6b4731', roughness: 0.66 },
    eyes: { color: '#241d1a', roughness: 0.22 },
    eyebrows: { color: '#563826', roughness: 0.70 },
    mouth: { color: '#c87e70', roughness: 0.58 },
    top: { color: '#52624e', roughness: 0.78 },
    topAccent: { color: '#efe9dc', roughness: 0.74 },
    bottom: { color: '#b7956c', roughness: 0.78 },
    shoes: { color: '#f3f0ea', roughness: 0.65 },
    shoeSole: { color: '#dcd7cd', roughness: 0.80 },
    accessory: { color: '#eae0cc', roughness: 0.74 },
    accessoryDark: { color: '#332a26', roughness: 0.35 },
    backdrop: { color: '#f0e2cb', roughness: 1.0 },
  },
  'woman-hoodie': {
    skin: { color: '#f3c2a4', roughness: 0.56 },
    hair: { color: '#b47445', roughness: 0.65 },
    eyes: { color: '#261e1b', roughness: 0.22 },
    eyebrows: { color: '#8a5530', roughness: 0.70 },
    mouth: { color: '#cc7b6f', roughness: 0.58 },
    top: { color: '#beab96', roughness: 0.80 },
    topAccent: { color: '#e8dfd4', roughness: 0.76 },
    bottom: { color: '#ca9ca9', roughness: 0.78 },
    shoes: { color: '#f3f0ea', roughness: 0.65 },
    shoeSole: { color: '#dcd7cd', roughness: 0.80 },
    accessory: { color: '#ebe2d6', roughness: 0.76 },
    accessoryDark: { color: '#9c8a78', roughness: 0.78 },
    backdrop: { color: '#f0e2cb', roughness: 1.0 },
  },
  'man-beard': {
    skin: { color: '#efc0a2', roughness: 0.56 },
    hair: { color: '#4d3528', roughness: 0.68 },
    eyes: { color: '#241d1a', roughness: 0.22 },
    eyebrows: { color: '#452f23', roughness: 0.70 },
    mouth: { color: '#b8766a', roughness: 0.60 },
    top: { color: '#383431', roughness: 0.76 },
    topAccent: { color: '#efe9dd', roughness: 0.74 },
    bottom: { color: '#bba790', roughness: 0.78 },
    shoes: { color: '#b19d86', roughness: 0.72 },
    shoeSole: { color: '#8f7d69', roughness: 0.82 },
    accessory: { color: '#252221', roughness: 0.22, metalness: 0.15 },
    accessoryDark: { color: '#1b1919', roughness: 0.16, metalness: 0.25 },
    backdrop: { color: '#f0e2cb', roughness: 1.0 },
  },
  'woman-bun': {
    skin: { color: '#f5c5a8', roughness: 0.56 },
    hair: { color: '#e2bf7a', roughness: 0.64 },
    eyes: { color: '#261e1b', roughness: 0.22 },
    eyebrows: { color: '#bfa062', roughness: 0.70 },
    mouth: { color: '#d08074', roughness: 0.58 },
    top: { color: '#798da9', roughness: 0.76 },
    topAccent: { color: '#6b7f9b', roughness: 0.78 },
    bottom: { color: '#697d99', roughness: 0.78 },
    shoes: { color: '#f3f0ea', roughness: 0.65 },
    shoeSole: { color: '#dcd7cd', roughness: 0.80 },
    accessory: { color: '#f1e7d5', roughness: 0.74 },
    accessoryDark: { color: '#d9ccb6', roughness: 0.76 },
    backdrop: { color: '#f0e2cb', roughness: 1.0 },
  },
}

export const RIG: Record<CharacterLook, {
  background: string
  turnaroundBg: string
  envBase: string
  envTop: number
  envTopColor: string
  envSide: number
  envSideColor: string
  key: number
  keyColor: string
  bloom: number
}> = {
  clay: {
    background: '#ededed',
    turnaroundBg: '#0b0b0c',
    envBase: '#686868',
    envTop: 1.8,
    envTopColor: '#ffffff',
    envSide: 1.0,
    envSideColor: '#f2f2f2',
    key: 2.0,
    keyColor: '#ffffff',
    bloom: 0,
  },
  colour: {
    background: '#f0e2cb',
    turnaroundBg: '#1b1917',
    envBase: '#9a8368',
    envTop: 1.9,
    envTopColor: '#fff4e3',
    envSide: 1.35,
    envSideColor: '#ffdfba',
    key: 2.2,
    keyColor: '#ffeed9',
    bloom: 0.25,
  },
} as const

export const CharacterLookContext = createContext<CharacterLook>('clay')
export const useCharacterLook = () => useContext(CharacterLookContext)

export const CharacterIdContext = createContext<string>('woman-brown-hair')
export const useCharacterId = () => useContext(CharacterIdContext)

export function Mat({ role, ...rest }: { role: MaterialRole } & Record<string, unknown>) {
  const look = useCharacterLook()
  const charId = useCharacterId()
  const palette = look === 'clay'
    ? CLAY_PALETTE
    : (CHARACTER_COLOR_PALETTES[charId] ?? CHARACTER_COLOR_PALETTES['woman-brown-hair'])
  const spec = palette[role]
  return (
    <meshStandardMaterial
      color={spec.color}
      roughness={spec.roughness}
      metalness={spec.metalness ?? 0}
      {...rest}
    />
  )
}
