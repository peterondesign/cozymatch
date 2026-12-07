import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const OUT_DIR = '/tmp/promo-work/overlays'
mkdirSync(OUT_DIR, { recursive: true })

function dataUri(relPath, mime = 'image/png') {
  const full = path.join('/Users/peteriyitor/Projects/cozymatch', relPath)
  const b64 = readFileSync(full).toString('base64')
  return `data:${mime};base64,${b64}`
}

const LOGO = dataUri('public/assets/brand/cozy_matcha_cafe_logo_dark.svg', 'image/svg+xml')
const DRINK_STRAWBERRY = dataUri('src/visual-system/ui/assets/qte/drinks/strawberry-iced-matcha.png')
const DRINK_PEACH = dataUri('src/visual-system/ui/assets/qte/drinks/iced-peach-tea.png')
const DRINK_MANGO = dataUri('src/visual-system/ui/assets/qte/drinks/iced-mango-tea.png')
const MATCHA = dataUri('src/visual-system/ui/assets/inventory/matcha-powder.png')
const STRAWBERRY = dataUri('src/visual-system/ui/assets/inventory/strawberry.png')

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1920px; height: 1080px;
    font-family: "SF Pro Rounded", "Avenir Next Rounded", "Nunito", ui-rounded, system-ui, sans-serif;
    overflow: hidden;
  }
  .pill {
    display: inline-flex; align-items: center; gap: 18px;
    padding: 20px 36px; border-radius: 999px;
    background: rgba(255, 250, 238, 0.94);
    border: 4px solid #d6b67d;
    box-shadow: 0 14px 36px rgba(62, 37, 15, 0.28);
    color: #4b311e;
  }
  .pill-dark {
    background: rgba(94, 62, 38, 0.92);
    border-color: #f3d28c;
    color: #fff8e8;
  }
  .tag {
    display: inline-block; padding: 8px 18px; border-radius: 999px;
    background: #84a948; color: #fffdf5; font-size: 24px; font-weight: 850;
    letter-spacing: 0.06em; text-transform: uppercase;
  }
  .headline {
    font-size: 54px; font-weight: 900; line-height: 1.08; letter-spacing: -0.02em;
  }
  .sub {
    font-size: 30px; font-weight: 700; opacity: 0.88; margin-top: 6px;
  }
`

const OVERLAYS = [
  {
    name: 'overlay-01-drinks.png',
    transparent: true,
    html: `
      <div style="position:absolute; left:72px; bottom:76px; display:flex; align-items:center; gap:24px;">
        <div class="pill" style="padding:22px 34px; border-radius:34px;">
          <img src="${DRINK_STRAWBERRY}" style="width:110px; height:110px; object-fit:contain;" />
          <div>
            <span class="tag">Step 1 · Craft</span>
            <div class="headline">Whisk, Pour &amp; Match Drinks</div>
            <div class="sub">Layer matcha, fruit &amp; milk to perfection</div>
          </div>
        </div>
      </div>
      <div style="position:absolute; right:72px; top:68px;">
        <div class="pill pill-dark">
          <img src="${MATCHA}" style="width:52px; height:52px; object-fit:contain;" />
          <span style="font-size:30px; font-weight:850;">Cozy Matcha Cafe</span>
        </div>
      </div>
    `,
  },
  {
    name: 'overlay-02-upgrades-garden.png',
    transparent: true,
    html: `
      <div style="position:absolute; left:72px; bottom:76px;">
        <div class="pill" style="padding:22px 34px; border-radius:34px;">
          <img src="${STRAWBERRY}" style="width:96px; height:96px; object-fit:contain;" />
          <div>
            <span class="tag" style="background:#d08c3e;">Grow &amp; Decorate</span>
            <div class="headline">Upgrade Your Café &amp; Tend the Garden</div>
            <div class="sub">Unlock cozy decor · Water &amp; harvest fresh crops</div>
          </div>
        </div>
      </div>
    `,
  },
  {
    name: 'overlay-03-grocer-convo.png',
    transparent: true,
    html: `
      <div style="position:absolute; left:72px; bottom:76px;">
        <div class="pill" style="padding:22px 34px; border-radius:34px;">
          <img src="${DRINK_PEACH}" style="width:96px; height:96px; object-fit:contain;" />
          <div>
            <span class="tag" style="background:#5c8e78;">Stock Up &amp; Chat</span>
            <div class="headline">Shop Supplies &amp; Meet Visitors</div>
            <div class="sub">Restock fresh fruit · Warm conversations boost tips</div>
          </div>
        </div>
      </div>
    `,
  },
  {
    name: 'overlay-04-park-walk.png',
    transparent: true,
    html: `
      <div style="position:absolute; left:72px; bottom:76px;">
        <div class="pill" style="padding:22px 34px; border-radius:34px;">
          <img src="${DRINK_MANGO}" style="width:96px; height:96px; object-fit:contain;" />
          <div>
            <span class="tag" style="background:#7a9e43;">Explore the Park</span>
            <div class="headline">A Living, Cozy World</div>
            <div class="sub">Stroll the park, café, garden &amp; grocer anytime</div>
          </div>
        </div>
      </div>
    `,
  },
  {
    name: 'endcard.png',
    transparent: false,
    html: `
      <div style="
        width:1920px; height:1080px;
        background: radial-gradient(circle at 50% 35%, #fffaf0 0%, #f5e6c8 65%, #e8d0a3 100%);
        display:flex; flex-direction:column; align-items:center; justify-content:center; gap:34px;
        position:relative;
      ">
        <img src="${DRINK_STRAWBERRY}" style="position:absolute; left:150px; top:210px; width:260px; transform:rotate(-10deg); filter:drop-shadow(0 18px 28px rgba(75,49,30,0.22));" />
        <img src="${DRINK_PEACH}" style="position:absolute; right:160px; top:200px; width:260px; transform:rotate(10deg); filter:drop-shadow(0 18px 28px rgba(75,49,30,0.22));" />
        <img src="${MATCHA}" style="position:absolute; left:240px; bottom:150px; width:190px; transform:rotate(8deg); filter:drop-shadow(0 14px 22px rgba(75,49,30,0.18));" />
        <img src="${STRAWBERRY}" style="position:absolute; right:240px; bottom:160px; width:175px; transform:rotate(-8deg); filter:drop-shadow(0 14px 22px rgba(75,49,30,0.18));" />

        <img src="${LOGO}" style="width:520px; max-height:260px; object-fit:contain; filter:drop-shadow(0 12px 24px rgba(75,49,30,0.16));" />

        <div style="font-size:42px; font-weight:800; color:#5a3d28; text-align:center;">
          Open your café · Craft drinks · Grow your garden
        </div>

        <div style="
          display:inline-flex; align-items:center; gap:20px;
          padding:28px 64px; border-radius:999px;
          background: linear-gradient(180deg, #8db34d 0%, #6d9335 100%);
          border: 5px solid #fff6df;
          box-shadow: 0 18px 40px rgba(79, 108, 34, 0.36);
          color: #fffdf5; font-size:52px; font-weight:950; letter-spacing:0.01em;
        ">
          Play Now · cozymatch.vercel.app
        </div>

        <div style="font-size:28px; font-weight:750; color:#6d5137; opacity:0.85;">
          Free in your browser on Mobile &amp; Desktop
        </div>
      </div>
    `,
  },
]

async function main() {
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
    for (const item of OVERLAYS) {
      await page.setContent(`<!doctype html><html><head><style>${BASE_CSS}</style></head><body style="background:${item.transparent ? 'transparent' : '#fffaf0'}">${item.html}</body></html>`)
      const out = path.join(OUT_DIR, item.name)
      await page.screenshot({ path: out, omitBackground: item.transparent })
      console.log(`Rendered ${out}`)
    }
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
