import { useEffect, useState } from 'react'

/** Slots a modeller can fill with hand-made / purchased GLBs in public/assets/park-v2/hero/. */
export type HeroSlot =
  | 'grocer' | 'kiosk' | 'bridge' | 'garden'
  | 'cherryTree' | 'oakTree' | 'bush' | 'boulder' | 'bench' | 'lamp'

/** Real-world height (metres) each hero model is scaled to, so any source scale works. */
export const HERO_HEIGHTS: Record<HeroSlot, number> = {
  grocer: 4.6, kiosk: 3.4, bridge: 1.4, garden: 0.85,
  cherryTree: 4.9, oakTree: 5.1, bush: 1.1, boulder: 0.7, bench: 0.95, lamp: 2.7,
}

const HERO_DIR = '/assets/park-v2/hero/'
let manifest: Promise<Partial<Record<HeroSlot, string>>> | null = null

function loadManifest() {
  manifest ??= fetch(`${HERO_DIR}manifest.json`)
    .then(r => (r.ok ? r.json() : {}))
    .catch(() => ({}))
  return manifest
}

/** Returns the hero GLB for a slot if one is listed in the manifest, otherwise the procedural fallback. */
export function useHeroAsset(slot: HeroSlot, fallback: string) {
  const [hero, setHero] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    loadManifest().then(m => { if (live && m[slot]) setHero(HERO_DIR + m[slot]) })
    return () => { live = false }
  }, [slot])
  return hero ? { url: hero, targetHeight: HERO_HEIGHTS[slot] } : { url: fallback, targetHeight: undefined }
}
