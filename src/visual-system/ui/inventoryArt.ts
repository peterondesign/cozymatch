const art = import.meta.glob<string>('./assets/inventory/*.png', { eager: true, import: 'default' })
const filenames: Record<string, string> = {
  matcha: 'matcha-powder', tea: 'tea-leaves', sugar: 'sugar-cubes', ice: 'ice-cubes', honey: 'tea-jar',
}

export function inventoryArt(id: string) {
  return art[`./assets/inventory/${filenames[id] ?? id}.png`]
}
