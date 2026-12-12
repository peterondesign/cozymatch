import traditionalHotMatcha from '../assets/qte/drinks/traditional-hot-matcha.png'
import honeyIcedMatchaLatte from '../assets/qte/drinks/honey-iced-matcha-latte.png'
import strawberryIcedMatcha from '../assets/qte/drinks/strawberry-iced-matcha.png'
import hotPeachTea from '../assets/qte/drinks/hot-peach-tea.png'
import icedPeachTea from '../assets/qte/drinks/iced-peach-tea.png'
import icedMangoTea from '../assets/qte/drinks/iced-mango-tea.png'
import icedWatermelonTea from '../assets/qte/drinks/iced-watermelon-tea.png'
import berryBananaMatcha from '../assets/qte/drinks/berry-banana-matcha.png'
import warmHoneyMatchaLatte from '../assets/qte/drinks/warm-honey-matcha-latte.png'
import hotGreenTea from '../assets/qte/drinks/hot-green-tea.png'

const drinks = [
  { name: 'Traditional Hot Matcha', src: traditionalHotMatcha, type: 'HOT', accent: '#87a64b' },
  { name: 'Honey Iced Matcha Latte', src: honeyIcedMatchaLatte, type: 'ICED', accent: '#dcb45f' },
  { name: 'Strawberry Iced Matcha', src: strawberryIcedMatcha, type: 'ICED', accent: '#dc7d78' },
  { name: 'Hot Peach Tea', src: hotPeachTea, type: 'HOT', accent: '#e5ad67' },
  { name: 'Iced Peach Tea', src: icedPeachTea, type: 'ICED', accent: '#efbb73' },
  { name: 'Iced Mango Tea', src: icedMangoTea, type: 'ICED', accent: '#efbd4f' },
  { name: 'Iced Watermelon Tea', src: icedWatermelonTea, type: 'ICED', accent: '#df7d83' },
  { name: 'Berry Banana Matcha', src: berryBananaMatcha, type: 'ICED', accent: '#897ca5' },
  { name: 'Warm Honey Matcha Latte', src: warmHoneyMatchaLatte, type: 'WARM', accent: '#cda85d' },
  { name: 'Hot Green Tea', src: hotGreenTea, type: 'HOT', accent: '#8eab66' },
] as const

export function drinkArt(name: string) {
  return drinks.find(drink => drink.name === name || drink.name === `${name} Tea`)?.src
}

export function DrinkIconLibrary() {
  return (
    <section className="cozy-qte-drink-library" aria-label="Drink PNG icon library">
      <header className="cozy-qte-drink-library-header">
        <div>
          <span className="cozy-qte-all-kicker">DRINK ICONS</span>
          <h2>Drink Recipe PNG Library</h2>
          <p>Transparent 3D-style drink assets for recipe cards and preparation navigation.</p>
        </div>
      </header>
      <div className="cozy-qte-drink-grid">
        {drinks.map(drink => (
          <article key={drink.name} className="cozy-qte-drink-card">
            <div className="cozy-qte-drink-art">
              <img src={drink.src} alt={drink.name} draggable={false} />
              <span className="cozy-qte-drink-type" style={{ borderColor: drink.accent, color: drink.accent }}>
                {drink.type}
              </span>
            </div>
            <h3>{drink.name}</h3>
          </article>
        ))}
      </div>
    </section>
  )
}
