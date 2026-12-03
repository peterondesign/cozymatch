import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const outDir = path.join(root, 'public', 'assets', 'park')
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

  let res = await postWithRetry(`https://api.replicate.com/v1/models/${modelOwner}/${modelName}/predictions`, { input })
  if (res.status === 404 || res.status === 422) {
    const metaRes = await fetch(`https://api.replicate.com/v1/models/${modelOwner}/${modelName}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const meta = await metaRes.json()
    const version = meta.latest_version?.id
    if (!version) throw new Error(`No version found for ${modelOwner}/${modelName}`)
    res = await postWithRetry('https://api.replicate.com/v1/predictions', { version, input })
  }
  let pred = await res.json()
  if (!res.ok) throw new Error(`Replicate failed (${res.status}): ${JSON.stringify(pred)}`)
  while (pred.status === 'starting' || pred.status === 'processing') {
    await new Promise(r => setTimeout(r, 2500))
    const poll = await fetch(pred.urls.get, { headers: { Authorization: `Bearer ${token}` } })
    pred = await poll.json()
  }
  if (pred.status !== 'succeeded') throw new Error(`Replicate ${pred.status}: ${pred.error}`)
  return pred.output
}

async function download(url, dest) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Download failed (${res.status})`)
  await writeFile(dest, Buffer.from(await res.arrayBuffer()))
}

const env = await readEnv()
const token = env.REPLICATE_API_TOKEN
if (!token) throw new Error('REPLICATE_API_TOKEN missing in .env')

const dest = path.join(outDir, 'grocer-pavilion.glb')
if (await exists(dest)) {
  console.log('grocer-pavilion.glb: already exists')
  process.exit(0)
}

console.log('grocer-pavilion.glb: generating reference image via flux-schnell...')
const imgOut = await replicateRun(token, 'black-forest-labs', 'flux-schnell', {
  prompt: 'Cozy Disney Pixar 3D diorama building: a charming curved arched olive-green roof organic grocery market pavilion, warm cream walls, green-and-cream striped storefront awning, glowing pale-green two-leaf emblem on the front gable, large warm-lit glass windows showing wooden crates of fresh fruits and vegetables inside, two outdoor wooden fruit crates in front, warm wall lanterns, isolated on a plain solid light-gray background, three-quarter front isometric view, no ground plane, no people.',
  aspect_ratio: '1:1',
  num_outputs: 1,
  output_format: 'png',
})
const imgUrl = Array.isArray(imgOut) ? imgOut[0] : imgOut
if (!imgUrl) throw new Error('No reference image returned')

console.log('grocer-pavilion.glb: converting to 3D GLB via firtoz/trellis...')
const meshOut = await replicateRun(token, 'firtoz', 'trellis', {
  images: [imgUrl],
  generate_model: true,
  texture_size: 1024,
  mesh_simplify: 0.92,
})
const glbUrl = meshOut?.model_file || (typeof meshOut === 'string' ? meshOut : null)
if (!glbUrl) throw new Error(`No GLB URL returned: ${JSON.stringify(meshOut)}`)
await download(glbUrl, dest)
console.log('grocer-pavilion.glb: saved!')
