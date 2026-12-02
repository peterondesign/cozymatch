import { execFile } from 'node:child_process'
import { copyFile, mkdtemp, readdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = process.cwd()
const assetDirectory = path.join(root, 'public', 'assets', 'grocer')
const cli = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'gltf-transform.cmd' : 'gltf-transform')
const temporaryDirectory = await mkdtemp(path.join(tmpdir(), 'cozymatch-glb-'))

try {
  const files = (await readdir(assetDirectory)).filter(file => file.endsWith('.glb')).sort()
  for (const file of files) {
    const source = path.join(assetDirectory, file)
    const output = path.join(temporaryDirectory, file)
    const before = (await stat(source)).size
    await run(cli, [
      'optimize',
      source,
      output,
      '--texture-size',
      '512',
      '--texture-compress',
      'webp',
      '--compress',
      'meshopt',
      '--simplify',
      'false',
    ])
    const after = (await stat(output)).size
    await copyFile(output, source)
    console.log(`${file}: ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`)
  }
} finally {
  await rm(temporaryDirectory, { recursive: true })
}
