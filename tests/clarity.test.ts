import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

it.each(['localhost', 'cozymatch.vercel.app', 'example.com'])(
  'loads and queues Clarity on %s',
  (hostname) => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
    expect(html).toContain('<div id="root" class="clarity-unmask"></div>')
    const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1]
    const script = head?.match(/<script type="text\/javascript">([\s\S]*?)<\/script>/)?.[1]
    expect(script).toBeDefined()

    const insertedScript = { async: 0, src: '' }
    const insertBefore = vi.fn()
    const firstScript = { parentNode: { insertBefore } }
    const document = {
      createElement: vi.fn(() => insertedScript),
      getElementsByTagName: vi.fn(() => [firstScript]),
    }
    const window: {
      location: { hostname: string }
      clarity?: ((...args: string[]) => void) & { q?: IArguments[] }
    } = { location: { hostname } }

    if (!script) throw new Error('Clarity script is missing from the head')
    runInNewContext(script, { window, document })

    expect(insertedScript).toEqual({ async: 1, src: 'https://www.clarity.ms/tag/zpjwbzbgjr' })
    expect(insertBefore).toHaveBeenCalledWith(insertedScript, firstScript)
    if (!window.clarity) throw new Error('Clarity was not initialized')
    window.clarity('event', 'test')
    expect(Array.from(window.clarity.q?.[0] ?? [])).toEqual(['event', 'test'])
  },
)
