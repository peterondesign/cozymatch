// Renders every café decoration from its real 3D component into the shop thumbnails.
// Needs the dev server (npm run dev) and Playwright: node scripts/render-decor-thumbnails.mjs [baseUrl]
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const base = process.argv[2] ?? 'http://localhost:5173'
const out = path.resolve('src/visual-system/ui/assets/decor')
fs.mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 480, height: 330 }, deviceScaleFactor: 1 })
await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort())
await page.goto(`${base}/visual-system/decor`)
await page.waitForSelector('a[href^="?item="]', { timeout: 60000 })
const ids = await page.$$eval('a[href^="?item="]', links => links.map(a => a.getAttribute('href').slice(6)))
for (const id of ids) {
  if (process.argv.includes('--missing') && fs.existsSync(path.join(out, `${id}.png`))) continue
  await page.goto(`${base}/visual-system/decor?item=${id}`)
  await page.waitForSelector('canvas')
  await page.waitForTimeout(2500)
  await page.screenshot({ path: path.join(out, `${id}.png`) })
  console.log('rendered', id)
}
await browser.close()
