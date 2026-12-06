import { GrocerShop } from './GrocerShop'

/** The grocery store; the playable route and the visual-system preview are the same scene. */
export function GrocerPage(_: { playable?: boolean }) {
  return <GrocerShop />
}
