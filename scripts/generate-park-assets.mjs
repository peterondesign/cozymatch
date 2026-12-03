// Generates the park's hero props with FAL: image-to-3D from crops of the target
// screenshot (so the style matches exactly) or text-to-image-to-3D for new buildings.
// FAL_AI_KEY is read from the ignored .env and never reaches the browser.
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const args = process.argv.slice(2)
const force = args.includes('--force')
const only = args.find(argument => argument.startsWith('--only='))?.slice('--only='.length)?.split(',')

const style = [
  'Cozy Animal Crossing and soft Pixar miniature diorama style, hand-painted textures, soft rounded bevels, warm golden-hour colours,',
  'smooth matte materials, isolated on a plain light-gray background, full object visible, three-quarter front view, no ground plane, no text, no watermark.',
].join(' ')

const assets = [
  {
    id: 'tea-house',
    faces: 16000,
    prompt: `A cozy Japanese matcha tea house building, two-tier dark grey slate tile roof with upturned eaves, dark timber frame and warm cream plaster walls, small chimney with a puff of steam, wide front veranda with a low wooden railing, paper-lantern glow from latticed windows, green noren curtain with a leaf emblem over the doorway, a hanging green sign and a small red paper lantern. ${style}`,
  },
  {
    id: 'cherry-tree',
    faces: 14000,
    prompt: `A single lush cherry blossom tree with a thick brown trunk, round full cloud-like canopy of soft pink flower clusters with a few lighter pink highlights, gnarled forked branches, rounded volumetric foliage blobs. ${style}`,
  },
  {
    id: 'oak-tree',
    faces: 12000,
    prompt: `A single round leafy green oak tree with a short brown trunk and a full rounded canopy made of fluffy cloud-like clusters of bright spring-green leaves, soft painterly shading. ${style}`,
  },
  { id: 'flower-bush', crop: 'flower-bush.png', faces: 5000 },
  { id: 'lantern', crop: 'lantern.png', faces: 3500 },
  {
    id: 'grocer-shop',
    faces: 16000,
    prompt: `A charming large enclosed Japanese-style neighbourhood grocery shop building, two storeys, warm timber facade with cream plaster, wide glass display windows glowing amber, green and white striped scalloped fabric awning, open central doorway with a green noren curtain, hanging wooden leaf-logo sign, crates of colourful fruit and vegetables at the front, dark grey ceramic tile roof with a small chimney, potted plants. ${style}`,
  },
]

async function readEnv() {
  const source = await readFile(path.join(root, '.env'), 'utf8')
  return Object.fromEntries(source.split(/\r?\n/).filter(line => line && !line.trim().startsWith('#') && line.includes('=')).map(line => {
    const index = line.indexOf('=')
    return [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^['"]|['"]$/g, '')]
  }))
}

const env = await readEnv()
if (!env.FAL_AI_KEY) throw new Error('FAL_AI_KEY is required in .env')

async function queue(endpoint, input) {
  const headers = { Authorization: `Key ${env.FAL_AI_KEY}`, 'Content-Type': 'application/json' }
  const submit = await fetch(`https://queue.fal.run/${endpoint}`, { method: 'POST', headers, body: JSON.stringify(input) })
  const queued = await submit.json()
  if (!submit.ok) throw new Error(`${endpoint} submit failed (${submit.status}): ${JSON.stringify(queued)}`)
  for (let attempt = 0; attempt < 300; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 3000))
    const status = await (await fetch(queued.status_url, { headers })).json()
    if (status.status === 'COMPLETED') {
      const response = await fetch(queued.response_url, { headers })
      const result = await response.json()
      if (!response.ok) throw new Error(`${endpoint} result failed (${response.status}): ${JSON.stringify(result)}`)
      return result
    }
    if (status.status === 'FAILED' || status.status === 'CANCELLED') throw new Error(`${endpoint} ${status.status}: ${JSON.stringify(status)}`)
  }
  throw new Error(`${endpoint} timed out`)
}

const exists = async file => stat(file).then(() => true, () => false)
const download = async (url, destination) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`)
  await writeFile(destination, Buffer.from(await response.arrayBuffer()))
}

async function generate(asset) {
  const work = path.join(root, '.asset-work', 'park', asset.id)
  const model = path.join(work, `${asset.id}.glb`)
  await mkdir(work, { recursive: true })
  if (!force && await exists(model)) { console.log(`${asset.id}: using completed model`); return model }

  let imageUrl
  if (asset.crop) {
    const crop = await readFile(path.join(root, '.asset-work', 'park', 'crops', asset.crop))
    console.log(`${asset.id}: isolating crop`)
    const cut = await queue('fal-ai/birefnet/v2', { image_url: `data:image/png;base64,${crop.toString('base64')}`, output_format: 'png' })
    imageUrl = cut.image?.url
    if (!imageUrl) throw new Error(`${asset.id}: background removal returned nothing`)
    await download(imageUrl, path.join(work, 'reference.png'))
  } else {
    console.log(`${asset.id}: generating reference image`)
    const image = await queue('fal-ai/flux/dev', { prompt: asset.prompt, num_images: 1, image_size: { width: 1024, height: 1024 }, num_inference_steps: 28, guidance_scale: 3.5 })
    imageUrl = image.images?.[0]?.url
    if (!imageUrl) throw new Error(`${asset.id}: no reference image returned`)
    await download(imageUrl, path.join(work, 'reference.png'))
  }

  console.log(`${asset.id}: generating textured GLB`)
  const mesh = await queue('tripo3d/tripo/v2.5/image-to-3d', {
    image_url: imageUrl,
    face_limit: asset.faces,
    texture: 'standard',
    pbr: false,
    texture_alignment: 'original_image',
    orientation: 'align_image',
    auto_size: false,
  })
  await writeFile(path.join(work, 'mesh-result.json'), JSON.stringify(mesh, null, 2))
  const url = mesh.pbr_model?.url ?? mesh.model_mesh?.url
  if (!url) throw new Error(`${asset.id}: no model returned`)
  await download(url, model)
  console.log(`${asset.id}: done`)
  return model
}

const outDir = path.join(root, 'public', 'assets', 'park')
await mkdir(outDir, { recursive: true })
const selected = assets.filter(a => !only || only.includes(a.id))
const results = await Promise.allSettled(selected.map(async asset => {
  const model = await generate(asset)
  await copyFile(model, path.join(outDir, `${asset.id}.glb`))
  console.log(`${asset.id}: published public/assets/park/${asset.id}.glb`)
}))
for (const [i, result] of results.entries()) if (result.status === 'rejected') console.error(`FAILED ${selected[i].id}:`, result.reason?.message ?? result.reason)
