import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const args = new Set(process.argv.slice(2))
const publish = args.has('--publish')
const force = args.has('--force')
const onlyArg = process.argv.find(argument => argument.startsWith('--only='))
const only = onlyArg?.slice('--only='.length)

const shared = [
  'Low-poly cozy 3D game prop for a warm Japanese matcha grocery simulator.',
  'Isolated and centered on a solid light-gray background, fully visible, no floor, shelf, crate, text, watermark, or dramatic cast shadow.',
  'Soft rounded bevels, warm hand-painted diffuse colors, matte natural materials, gentle baked ambient occlusion, compact game-ready silhouette.',
  'Orthographic three-quarter front view with the complete object in frame.',
].join(' ')

const assets = [
  ['matcha', 'A shallow warm ceramic bowl filled with vivid green matcha powder, no utensil.', 'matcha.glb'],
  ['tea-leaves', 'A compact pile of curled dried green tea leaves in olive and sage colors, no bowl.', 'tea-leaves.glb'],
  ['sugar', 'A loose cluster of six rounded off-white sugar cubes with a fine frosty surface.', 'sugar.glb'],
  ['berries', 'A compact cluster of ripe red strawberries with leafy green crowns and subtle seeds.', 'berries.glb'],
  ['blueberries', 'A compact cluster of plump dusty-blue blueberries with small star-shaped crowns.', 'blueberries.glb'],
  ['banana', 'A small connected bunch of curved golden-yellow bananas with short brown tips.', 'banana.glb'],
  ['mango', 'A cluster of three plump golden-orange mangoes with one small green leaf.', 'mango.glb'],
  ['peach', 'A cluster of three blush-pink and peach-colored peaches with one small green leaf.', 'peach.glb'],
  ['watermelon', 'Two whole round watermelons with muted green striped rinds, no cut pieces.', 'watermelon.glb'],
  ['milk', 'Three reusable glass milk bottles filled with creamy milk, pale caps, and blank cream labels.', 'milk.glb'],
  ['water', 'Three small clear water bottles with pale blue caps, translucent blue liquid, and no lettering.', 'water.glb'],
  ['ice', 'A shallow ceramic bowl holding pale blue rounded translucent ice cubes.', 'ice.glb'],
  ['honey', 'Three short round glass jars of amber honey with cream lids and blank paper labels.', 'honey.glb'],
  ['wooden-rack', 'An empty freestanding tiered wooden grocery rack with two open shelves, low lips, and warm wood grain.', 'wooden-rack.glb'],
  ['shopping-cart', 'An empty chrome wire grocery cart with open empty basket, rounded tubular metal frame, exactly four visible wheels, and a horizontal brown wooden handle. NO groceries, NO bag, NO package, NO contents, NO box, NO people. Clean recognizable side and front silhouette.', 'shopping-cart.glb'],
  ['clerk', 'A friendly chibi Japanese shopkeeper, full body, cream shirt, green apron, straw hat, simple idle pose, no counter.', 'clerk.glb'],
].map(([id, prompt, filename]) => ({ id, prompt, filename }))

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

async function queue(env, endpoint, input) {
  const submit = await fetch(`https://queue.fal.run/${endpoint}`, {
    method: 'POST',
    headers: { Authorization: `Key ${env.FAL_AI_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const queued = await submit.json()
  if (!submit.ok) throw new Error(`${endpoint} submit failed (${submit.status}): ${JSON.stringify(queued)}`)

  for (let attempt = 0; attempt < 240; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 3000))
    const statusResponse = await fetch(queued.status_url, {
      headers: { Authorization: `Key ${env.FAL_AI_KEY}` },
    })
    const status = await statusResponse.json()
    if (status.status === 'COMPLETED') {
      const response = await fetch(queued.response_url, {
        headers: { Authorization: `Key ${env.FAL_AI_KEY}` },
      })
      const result = await response.json()
      if (!response.ok) throw new Error(`${endpoint} result failed (${response.status}): ${JSON.stringify(result)}`)
      return result
    }
    if (status.status === 'FAILED' || status.status === 'CANCELLED') {
      throw new Error(`${endpoint} ${status.status}: ${JSON.stringify(status)}`)
    }
  }
  throw new Error(`${endpoint} timed out`)
}

async function exists(filePath) {
  try {
    await stat(filePath)
    return true
  } catch {
    return false
  }
}

async function download(url, destination) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`)
  await writeFile(destination, Buffer.from(await response.arrayBuffer()))
}

function inspectGlb(buffer) {
  let offset = 12
  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset)
    const type = buffer.readUInt32LE(offset + 4)
    if (type === 0x4e4f534a) {
      const gltf = JSON.parse(buffer.subarray(offset + 8, offset + 8 + length).toString())
      const triangles = gltf.meshes
        .flatMap(mesh => mesh.primitives)
        .reduce((total, primitive) => total + gltf.accessors[primitive.indices].count / 3, 0)
      return Math.round(triangles)
    }
    offset += 8 + length
  }
  throw new Error('GLB metadata chunk was not found')
}

async function generate(env, asset) {
  const work = path.join(root, '.asset-work', asset.id)
  const previewPath = path.join(work, 'reference.webp')
  const modelPath = path.join(work, asset.filename)
  await mkdir(work, { recursive: true })
  if (!force && await exists(modelPath)) {
    console.log(`${asset.id}: using completed model`)
    return modelPath
  }

  console.log(`${asset.id}: generating isolated reference`)
  const imageResult = await queue(env, 'fal-ai/flux/schnell', {
    prompt: `${shared} ${asset.prompt}`,
    num_images: 1,
    image_size: { width: 1024, height: 1024 },
    num_inference_steps: 4,
    enable_safety_checker: true,
  })
  await writeFile(path.join(work, 'image-result.json'), JSON.stringify(imageResult, null, 2))
  const imageUrl = imageResult.images?.[0]?.url
  if (!imageUrl) throw new Error(`${asset.id}: no reference image returned`)
  await download(imageUrl, previewPath)

  console.log(`${asset.id}: generating 5k-triangle textured GLB`)
  const meshResult = await queue(env, 'tripo3d/tripo/v2.5/image-to-3d', {
    image_url: imageUrl,
    face_limit: 5000,
    texture: 'standard',
    pbr: true,
    texture_alignment: 'original_image',
    orientation: 'align_image',
    auto_size: false,
  })
  await writeFile(path.join(work, 'mesh-result.json'), JSON.stringify(meshResult, null, 2))
  const meshUrl = meshResult.pbr_model?.url ?? meshResult.model_mesh?.url
  if (!meshUrl) throw new Error(`${asset.id}: no model mesh returned`)
  await download(meshUrl, modelPath)
  const triangles = inspectGlb(await readFile(modelPath))
  console.log(`${asset.id}: generated ${triangles} triangles`)
  if (triangles > 5000) throw new Error(`${asset.id}: generated ${triangles} triangles, over budget`)
  return modelPath
}

const env = await readEnv()
if (!env.FAL_AI_KEY) throw new Error('FAL_AI_KEY is required in .env')
for (const asset of assets.filter(item => !only || item.id === only)) {
  const modelPath = await generate(env, asset)
  if (publish) {
    const destination = path.join(root, 'public', 'assets', 'grocer', asset.filename)
    await copyFile(modelPath, destination)
    console.log(`${asset.id}: published ${path.relative(root, destination)}`)
  }
}

if (publish) console.log('Run `npm run assets:optimize` to compress generated textures and geometry for the web.')
