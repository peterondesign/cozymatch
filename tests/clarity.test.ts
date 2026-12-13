import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createClarityCanvasMirror } from '../src/clarityCanvasMirror'

it.each(['localhost', 'cozymatch.vercel.app', 'example.com'])(
  'loads and queues Clarity on %s',
  (hostname) => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
    expect(html).toContain('<div id="root" data-clarity-unmask="true"></div>')
    expect(html).not.toContain('class="clarity-unmask"')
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

it('skips Clarity and CrazyGames scripts on capacitor: native iOS protocol', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? ''
  const clarityScript = head.match(/<script type="text\/javascript">([\s\S]*?)<\/script>/)?.[1]
  expect(clarityScript).toBeDefined()

  const insertBefore = vi.fn()
  const document = {
    createElement: vi.fn(() => ({ async: 0, src: '' })),
    getElementsByTagName: vi.fn(() => [{ parentNode: { insertBefore } }]),
  }
  const window: { location: { protocol: string; hostname: string }; clarity?: unknown } = {
    location: { protocol: 'capacitor:', hostname: 'localhost' },
  }

  runInNewContext(clarityScript!, { window, document })
  expect(insertBefore).not.toHaveBeenCalled()
  expect(window.clarity).toBeUndefined()
  expect(head).not.toContain('<script src="https://sdk.crazygames.com/')
})

describe('createClarityCanvasMirror', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('captures scaled JPEG frames on startup and active input, skips idle frames, and caps total bytes', () => {
    let clock = 0
    const listeners = new Map<string, Set<(...args: unknown[]) => void>>()
    const fakeWindow = {
      clarity: vi.fn(),
      addEventListener: (type: string, fn: (...args: unknown[]) => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set())
        listeners.get(type)!.add(fn)
      },
      removeEventListener: (type: string, fn: (...args: unknown[]) => void) => {
        listeners.get(type)?.delete(fn)
      },
    }
    vi.stubGlobal('window', fakeWindow)
    vi.stubGlobal('document', { hidden: false })

    let frameCounter = 0
    const drawImage = vi.fn()
    const offscreen = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toDataURL: vi.fn(() => `data:image/jpeg;base64,FRAME_${++frameCounter}`),
    } as unknown as HTMLCanvasElement
    const sourceCanvas = { width: 1920, height: 1080 } as HTMLCanvasElement
    const targetImg = { src: '', hidden: true } as HTMLImageElement

    const mirror = createClarityCanvasMirror(sourceCanvas, targetImg, {
      maxDim: 480,
      minIntervalMs: 1200,
      activeWindowMs: 3000,
      startupDelaysMs: [500, 1800],
      maxBytes: 90,
      now: () => clock,
      isHidden: () => false,
      createOffscreenCanvas: () => offscreen,
    })

    // Too early before first startup delay
    clock = 200
    mirror.onAfterRender()
    expect(targetImg.hidden).toBe(true)
    expect(drawImage).not.toHaveBeenCalled()

    // First startup capture scales 1920x1080 -> 480x270
    clock = 500
    mirror.onAfterRender()
    expect(targetImg.hidden).toBe(false)
    expect(targetImg.src).toBe('data:image/jpeg;base64,FRAME_1')
    expect(offscreen.width).toBe(480)
    expect(offscreen.height).toBe(270)

    // Second startup capture
    clock = 1800
    mirror.onAfterRender()
    expect(targetImg.src).toBe('data:image/jpeg;base64,FRAME_2')

    // Idle without interaction: does not keep sending frames
    clock = 6000
    mirror.onAfterRender()
    expect(targetImg.src).toBe('data:image/jpeg;base64,FRAME_2')

    // User interacts: next render after minIntervalMs captures frame 3
    clock = 6100
    for (const fn of listeners.get('pointermove') ?? []) fn()
    mirror.onAfterRender()
    expect(targetImg.src).toBe('data:image/jpeg;base64,FRAME_3')

    // Budget cap reached (~90 bytes across 3 frames): further captures stop
    clock = 8000
    for (const fn of listeners.get('pointermove') ?? []) fn()
    mirror.onAfterRender()
    expect(targetImg.src).toBe('data:image/jpeg;base64,FRAME_3')

    mirror.dispose()
    expect(listeners.get('pointermove')?.size ?? 0).toBe(0)
  })
})
