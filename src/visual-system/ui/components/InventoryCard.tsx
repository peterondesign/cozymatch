import matchaPowderImg from '../assets/inventory/matcha-powder.png'
import teaLeavesImg from '../assets/inventory/tea-leaves.png'
import sugarCubesImg from '../assets/inventory/sugar-cubes.png'
import strawberryImg from '../assets/inventory/strawberry.png'
import blueberryImg from '../assets/inventory/blueberry.png'
import bananaImg from '../assets/inventory/banana.png'
import mangoImg from '../assets/inventory/mango.png'
import peachImg from '../assets/inventory/peach.png'
import watermelonImg from '../assets/inventory/watermelon.png'
import milkImg from '../assets/inventory/milk.png'
import waterImg from '../assets/inventory/water.png'
import iceCubesImg from '../assets/inventory/ice-cubes.png'
import teaJarImg from '../assets/inventory/tea-jar.png'
import { BackButton, SatchelIcon } from './UiChromeIcons'
import { InventorySlot } from './InventorySlot'

type InventoryItemData = {
  id: string
  name: string
  count: number
  total: number
  img: string
  barTone: 'green' | 'olive' | 'orange' | 'red'
  hasWarning?: boolean
}

const INVENTORY_ITEMS_LEFT: InventoryItemData[] = [
  {
    id: 'matcha',
    name: 'Matcha Powder',
    count: 24,
    total: 30,
    img: matchaPowderImg,
    barTone: 'green',
  },
  {
    id: 'sugar',
    name: 'Sugar Cubes',
    count: 12,
    total: 20,
    img: sugarCubesImg,
    barTone: 'olive',
  },
  {
    id: 'milk',
    name: 'Milk',
    count: 14,
    total: 20,
    img: milkImg,
    barTone: 'olive',
  },
  {
    id: 'ice',
    name: 'Ice Cubes',
    count: 4,
    total: 20,
    img: iceCubesImg,
    barTone: 'red',
    hasWarning: true,
  },
]

const INVENTORY_ITEMS_RIGHT: InventoryItemData[] = [
  {
    id: 'tea',
    name: 'Tea Leaves',
    count: 18,
    total: 30,
    img: teaLeavesImg,
    barTone: 'green',
  },
  {
    id: 'fruit',
    name: 'Fruit',
    count: 6,
    total: 20,
    img: strawberryImg,
    barTone: 'orange',
    hasWarning: true,
  },
  {
    id: 'water',
    name: 'Water',
    count: 28,
    total: 30,
    img: waterImg,
    barTone: 'green',
  },
]

export function InventoryCard() {
  return (
    <article className="cozy-ui-screen-card cozy-ui-inventory-card" aria-label="Inventory">
      {/* Header Bar */}
      <header className="cozy-ui-card-header">
        <BackButton label="Back to cafe" />
        <div className="cozy-ui-card-title-group">
          <div className="cozy-ui-card-title-row">
            <SatchelIcon size={24} />
            <h2 className="cozy-ui-card-title">Inventory</h2>
          </div>
          <p className="cozy-ui-card-subtitle">Your ingredients and supplies.</p>
        </div>
      </header>

      {/* 2-Column Inventory Grid */}
      <div className="cozy-ui-inventory-grid">
        <div className="cozy-ui-inventory-column">
          {INVENTORY_ITEMS_LEFT.map(item => (
            <InventorySlot key={item.id} name={item.name} count={item.count} total={item.total} image={item.img} barTone={item.barTone} warning={item.hasWarning} />
          ))}
        </div>

        <div className="cozy-ui-inventory-column">
          {INVENTORY_ITEMS_RIGHT.map(item => (
            <InventorySlot key={item.id} name={item.name} count={item.count} total={item.total} image={item.img} barTone={item.barTone} warning={item.hasWarning} />
          ))}
        </div>
      </div>

      {/* Decorative Tea Jar in Corner */}
      <div className="cozy-ui-inventory-corner-prop" aria-hidden="true">
        <img src={teaJarImg} alt="" className="cozy-ui-tea-jar-img" />
      </div>
    </article>
  )
}
