import { useEffect } from 'react'
import { useGrocerStore } from './store'

export function Park() {
  const restockShelves = useGrocerStore(state => state.restockShelves)
  useEffect(() => { restockShelves() }, [restockShelves])
  return <main className="park">
    <div className="park-sun" aria-hidden="true" />
    <div className="park-cloud park-cloud-one" aria-hidden="true" />
    <div className="park-cloud park-cloud-two" aria-hidden="true" />
    <div className="park-hill park-hill-back" aria-hidden="true" />
    <div className="park-hill park-hill-front" aria-hidden="true" />
    <div className="park-path" aria-hidden="true" />
    <div className="park-card">
      <span className="park-kicker">COZY MATCHA CAFÉ</span>
      <h1>A little fresh air.</h1>
      <p>Welcome to the park. Your shopping cart and pantry are saved for your next visit.</p>
      <a href="/grocer">← Back to the grocer</a>
    </div>
  </main>
}
