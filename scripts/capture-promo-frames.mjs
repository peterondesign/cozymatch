import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const BASE_URL = 'http://127.0.0.1:5179'
const OUT_DIR = '/tmp/promo-work/frames'
mkdirSync(OUT_DIR, { recursive: true })

const SEED_GAME_STATE = JSON.stringify({
  state: {
    onboarded: true,
    playerName: 'Mochi',
    avatarId: 'avatar-1',
    recoveryCode: 'MATCHA-MOCHI-8K4P-Q7R2',
    currentLevel: 3,
    completedLevels: [1, 2],
    objectiveProgress: { L3_serve: 2 },
    currentScene: 'cafe',
    inGameMinutes: 15 * 60 + 40,
    totalGameMinutes: 15 * 60 + 40,
    audio: { music: 70, sfx: 85, ambient: 60 },
    ownedUpgrades: [
      'size_small',
      'exterior_fairy',
      'exterior_sakura',
      'interior_lanterns',
      'interior_flower',
      'interior_chawan_set',
    ],
    equippedUpgrades: {
      size: 'size_small',
      decor: ['exterior_fairy', 'exterior_sakura', 'interior_lanterns', 'interior_flower', 'interior_chawan_set'],
      exterior: 'exterior_sakura',
      interior: 'interior_lanterns',
      seating: null,
      lighting: 'exterior_fairy',
      greenery: 'interior_flower',
    },
    earningsHistory: [],
    lastSyncedAt: null,
    goldBoost: null,
    invitedGuests: [],
  },
  version: 0,
})

const SEED_GROCER_STATE = JSON.stringify({
  state: {
    coins: 1250,
    cart: [],
    pantry: {
      matcha: 14, water: 16, milk: 12, ice: 14, tea: 12, honey: 10,
      strawberry: 10, sugar: 10, peach: 8, mango: 8, watermelon: 8, blueberry: 8, banana: 8,
    },
    stock: {
      matcha: 6, water: 6, milk: 6, ice: 6, tea: 6, honey: 6,
      strawberry: 6, sugar: 6, peach: 6, mango: 6, watermelon: 6, blueberry: 6, banana: 6,
    },
  },
  version: 0,
})

async function captureScene(browser, name, urlPath, setup) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  await context.addInitScript(({ game, grocer }) => {
    localStorage.setItem('cozymatch-game', game)
    localStorage.setItem('cozymatch-grocer', grocer)
    localStorage.setItem('cozy-time-of-day', 'day')
  }, { game: SEED_GAME_STATE, grocer: SEED_GROCER_STATE })

  const page = await context.newPage()
  console.log(`Capturing ${name} (${urlPath})...`)
  await page.goto(`${BASE_URL}${urlPath}`, { waitUntil: 'domcontentloaded', timeout: 15000 })
  await page.waitForTimeout(2200)
  if (setup) await setup(page)
  const out = path.join(OUT_DIR, `${name}.png`)
  await page.screenshot({ path: out, timeout: 15000 })
  await context.close()
  console.log(`Saved ${out}`)
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'],
  })
  try {
    await captureScene(browser, '01-cafe-drinks', '/cafe?noloader=1', async (page) => {
      await page.waitForTimeout(1200)
    })
    await captureScene(browser, '02a-cafe-upgrades', '/cafe?noloader=1', async (page) => {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(500)
      const upgBtn = page.locator('button:has-text("Café upgrades")').first()
      if (await upgBtn.isVisible().catch(() => false)) {
        await upgBtn.click({ timeout: 2000 }).catch(() => {})
        await page.waitForTimeout(600)
      }
    })
    await captureScene(browser, '02b-garden', '/garden?noloader=1', async (page) => {
      await page.waitForTimeout(800)
    })
    await captureScene(browser, '03a-grocer', '/grocer?noloader=1&demo=matcha,strawberry,milk,honey', async (page) => {
      await page.waitForTimeout(1000)
    })
    await captureScene(browser, '03b-park-convo', '/park?noloader=1', async (page) => {
      await page.keyboard.press('KeyF').catch(() => {})
      await page.waitForTimeout(800)
    })
    await captureScene(browser, '04-park-walk', '/park?noloader=1', async (page) => {
      await page.keyboard.down('KeyD')
      await page.waitForTimeout(700)
      await page.keyboard.up('KeyD')
      await page.waitForTimeout(500)
    })
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
