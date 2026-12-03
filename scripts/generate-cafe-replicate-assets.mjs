import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const outDir = path.join(root, 'public', 'assets', 'cafe')
await mkdir(outDir, { recursive: true })

async function readEnv() {
  const source = await readFile(path.join(root, '.env'), 'utf8')
  return Object.fromEntries(source
    .split(/\r?\n/)
    .filter(line => line && !line.trim().startsWith('#') && line.includes('='))
    .map(line => {
      const index = line.indexOf('=')
      return [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^['"]|['"]$/g, '')]
    }))
}

async function exists(filePath) {
  try { await stat(filePath); return true } catch { return false }
}

async function replicateRun(token, modelOwner, modelName, input) {
  let url = `https://api.replicate.com/v1/models/${modelOwner}/${modelName}/predictions`
  let body = { input }
  let version = null

  const postWithRetry = async (targetUrl, payload) => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const r = await fetch(targetUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'wait=60' },
        body: JSON.stringify(payload),
      })
      if (r.status === 429) {
        const err = await r.json().catch(() => ({}))
        const waitSec = Number(err.retry_after || 10) + 1
        console.log(`  rate-limited, waiting ${waitSec}s...`)
        await new Promise(resolve => setTimeout(resolve, waitSec * 1000))
        continue
      }
      return r
    }
    throw new Error(`Replicate ${modelOwner}/${modelName} rate-limited too many times`)
  }

  let res = await postWithRetry(url, body)

  if (res.status === 404 || res.status === 422) {
    const metaRes = await fetch(`https://api.replicate.com/v1/models/${modelOwner}/${modelName}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const meta = await metaRes.json()
    version = meta.latest_version?.id
    if (!version) throw new Error(`No version found for ${modelOwner}/${modelName}: ${JSON.stringify(meta)}`)
    res = await postWithRetry('https://api.replicate.com/v1/predictions', { version, input })
  }

  let pred = await res.json()
  if (!res.ok) throw new Error(`Replicate ${modelOwner}/${modelName} failed (${res.status}): ${JSON.stringify(pred)}`)

  while (pred.status === 'starting' || pred.status === 'processing') {
    await new Promise(r => setTimeout(r, 2500))
    const poll = await fetch(pred.urls.get, { headers: { Authorization: `Bearer ${token}` } })
    pred = await poll.json()
  }

  if (pred.status !== 'succeeded') {
    throw new Error(`Replicate ${modelOwner}/${modelName} ${pred.status}: ${pred.error || JSON.stringify(pred)}`)
  }
  return pred.output
}

async function download(url, dest) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`)
  await writeFile(dest, Buffer.from(await res.arrayBuffer()))
}

const env = await readEnv()
const token = env.REPLICATE_API_TOKEN
if (!token) throw new Error('REPLICATE_API_TOKEN missing in .env')

const shared3d = [
  'Cozy Disney Pixar chibi 3D game asset for a warm Japanese matcha cafe.',
  'Isolated centered on a solid plain light-gray studio background, full object or character visible, front view, no floor, no shadow, no text.',
  'Soft rounded forms, hand-painted warm diffuse colors, gentle ambient occlusion, charming stylized proportions.',
].join(' ')

const props3d = [
  {
    file: 'maneki-neko.glb',
    prompt: 'A cute plump white ceramic Japanese Maneki-neko beckoning lucky cat figurine with one raised paw, red collar with a gold bell, smiling happy eyes, rosy cheeks.',
  },
  {
    file: 'blossom-vase.glb',
    prompt: 'A small round cream ceramic vase holding a bouquet of delicate pink Japanese cherry blossom branches with soft petals.',
  },
  {
    file: 'customer-kenji.glb',
    prompt: 'A friendly chibi Disney Pixar style elderly Japanese grandfather character standing upright, neat silver-gray hair, warm gentle smile, big expressive dark eyes, cozy charcoal gray knit cardigan over a cream collared shirt, hands relaxed at sides, full body.',
  },
  {
    file: 'customer-aya.glb',
    prompt: 'A friendly chibi Disney Pixar style young Japanese woman standing upright, warm chestnut bob haircut with a tiny pink hairclip, bright warm smile, cozy terracotta knit cardigan over a cream blouse, full body.',
  },
]

for (const item of props3d) {
  const dest = path.join(outDir, item.file)
  if (await exists(dest)) { console.log(`${item.file}: already exists`); continue }
  console.log(`${item.file}: generating reference image via flux-schnell...`)
  const imgOut = await replicateRun(token, 'black-forest-labs', 'flux-schnell', {
    prompt: `${shared3d} ${item.prompt}`,
    aspect_ratio: '1:1',
    num_outputs: 1,
    output_format: 'png',
  })
  const imgUrl = Array.isArray(imgOut) ? imgOut[0] : imgOut
  if (!imgUrl) throw new Error(`No image returned for ${item.file}`)
  console.log(`${item.file}: converting to 3D GLB via firtoz/trellis...`)
  const meshOut = await replicateRun(token, 'firtoz', 'trellis', {
    images: [imgUrl],
    generate_model: true,
    texture_size: 1024,
    mesh_simplify: 0.92,
  })
  const glbUrl = meshOut?.model_file || (typeof meshOut === 'string' ? meshOut : null)
  if (!glbUrl) throw new Error(`No GLB URL returned for ${item.file}: ${JSON.stringify(meshOut)}`)
  await download(glbUrl, dest)
  console.log(`${item.file}: saved!`)
}

console.log('All Replicate 3D assets generated!')
