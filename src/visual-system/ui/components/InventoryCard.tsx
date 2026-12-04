import matchaPowderImg from '../assets/inventory/matcha-powder.png'
import teaLeavesImg from '../assets/inventory/tea-leaves.png'
import sugarCubesImg from '../assets/inventory/sugar-cubes.png'
import fruitImg from '../assets/inventory/fruit.png'
import milkImg from '../assets/inventory/milk.png'
import waterImg from '../assets/inventory/water.png'
import iceCubesImg from '../assets/inventory/ice-cubes.png'
import teaJarImg from '../assets/inventory/tea-jar.png'
import {
  BackButton,
  SatchelIcon,
  WarningBadge,
} from './UiChromeIcons'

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
    img: fruitImg,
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

function InventoryItemCard({ item }: { item: InventoryItemData }) {
  const percentage = Math.round((item.count / item.total) * 100)

  return (
    <div className="cozy-ui-inventory-item-card">
      <div className="cozy-ui-inventory-item-art">
        <img src={item.img} alt={item.name} className="cozy-ui-inventory-item-img" />
      </div>

      <div className="cozy-ui-inventory-item-info">
        <div className="cozy-ui-inventory-item-header">
          <span className="cozy-ui-inventory-item-name">{item.name}</span>
          <span className="cozy-ui-inventory-item-count">
            {item.count} / {item.total}
          </span>
        </div>

        <div className="cozy-ui-inventory-bar-wrapper">
          <div
            className="cozy-ui-inventory-bar-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={item.total}
            aria-valuenow={item.count}
            aria-label={`${item.name} ${item.count} of ${item.total}`}
          >
            <div
              className={`cozy-ui-inventory-bar-fill cozy-ui-inventory-bar-fill--${item.barTone}`}
              style={{ width: `${percentage}%` }}
            />
          </div>

          {item.hasWarning && <WarningBadge />}
        </div>
      </div>
    </div>
  )
}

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
            <InventoryItemCard key={item.id} item={item} />
          ))}
        </div>

        <div className="cozy-ui-inventory-column">
          {INVENTORY_ITEMS_RIGHT.map(item => (
            <InventoryItemCard key={item.id} item={item} />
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
