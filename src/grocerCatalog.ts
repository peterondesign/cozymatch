export type Ingredient = {
  id: string
  name: string
  price: number
  icon: string
  glbPath: string | null
  shelfPosition: [number, number, number]
  color: string
  shape: 'fruit' | 'bowl' | 'bottle' | 'jar' | 'cubes' | 'banana' | 'watermelon'
}

export const RACK_CENTER = 2.5
export const RACK_SIDE_OFFSET = 1
export const RACK_SIDE_THICKNESS = 0.16
export const CART_WIDTH = 1.8
export const WALL_RACK_CENTER = 7.4

export function cartItemPosition(index: number): [number, number, number] {
  if (index === 12) return [0, 0.42, 0]
  const row = Math.floor(index / 4)
  return [(index % 4 - 1.5) * 0.34, 0.04, -0.34 + row * 0.34]
}

export const grocerCatalog: Ingredient[] = [
  { id: 'matcha', name: 'Matcha Powder', price: 10, icon: '🍵', glbPath: '/assets/grocer/matcha.glb', shelfPosition: [-WALL_RACK_CENTER, 1.65, -2.8], color: '#91a832', shape: 'bowl' },
  { id: 'tea', name: 'Green Tea Leaves', price: 7, icon: '🍃', glbPath: '/assets/grocer/tea-leaves.glb', shelfPosition: [-WALL_RACK_CENTER, 1.05, 0], color: '#668d32', shape: 'bowl' },
  { id: 'sugar', name: 'Sugar Cubes', price: 4, icon: '🍬', glbPath: '/assets/grocer/sugar.glb', shelfPosition: [-WALL_RACK_CENTER, 0.9, 2.7], color: '#fff5e0', shape: 'cubes' },
  { id: 'strawberry', name: 'Strawberries', price: 8, icon: '🍓', glbPath: '/assets/grocer/berries.glb', shelfPosition: [-RACK_CENTER, 0.9, -3.2], color: '#d93f35', shape: 'fruit' },
  { id: 'blueberry', name: 'Blueberries', price: 8, icon: '🫐', glbPath: '/assets/grocer/blueberries.glb', shelfPosition: [-RACK_CENTER, 0.9, -1.6], color: '#405b96', shape: 'fruit' },
  { id: 'banana', name: 'Bananas', price: 6, icon: '🍌', glbPath: '/assets/grocer/banana.glb', shelfPosition: [-RACK_CENTER, 0.9, 0], color: '#f5cb3a', shape: 'banana' },
  { id: 'mango', name: 'Mangoes', price: 9, icon: '🥭', glbPath: '/assets/grocer/mango.glb', shelfPosition: [-RACK_CENTER, 0.9, 1.6], color: '#f1b728', shape: 'fruit' },
  { id: 'peach', name: 'Peaches', price: 9, icon: '🍑', glbPath: '/assets/grocer/peach.glb', shelfPosition: [-RACK_CENTER, 0.9, 3.2], color: '#f5a27e', shape: 'fruit' },
  { id: 'watermelon', name: 'Watermelons', price: 10, icon: '🍉', glbPath: '/assets/grocer/watermelon.glb', shelfPosition: [RACK_CENTER, 0.9, -3], color: '#559047', shape: 'watermelon' },
  { id: 'milk', name: 'Milk Bottles', price: 6, icon: '🥛', glbPath: '/assets/grocer/milk.glb', shelfPosition: [RACK_CENTER, 0.9, -1], color: '#fff6db', shape: 'bottle' },
  { id: 'water', name: 'Water Bottles', price: 3, icon: '💧', glbPath: '/assets/grocer/water.glb', shelfPosition: [RACK_CENTER, 0.9, 1], color: '#a5d6e0', shape: 'bottle' },
  { id: 'ice', name: 'Ice Bowl', price: 3, icon: '🧊', glbPath: '/assets/grocer/ice.glb', shelfPosition: [RACK_CENTER, 0.9, 3], color: '#c4e7ef', shape: 'cubes' },
  { id: 'honey', name: 'Honey Jars', price: 9, icon: '🍯', glbPath: '/assets/grocer/honey.glb', shelfPosition: [WALL_RACK_CENTER, 1.15, 0], color: '#e9a323', shape: 'jar' },
]
