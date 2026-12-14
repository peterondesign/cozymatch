import { useEffect, type RefObject } from 'react'
import { addAfterEffect, useThree } from '@react-three/fiber'

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void
  }
}

export const CLARITY_MIRROR_MAX_DIM = 480
export const CLARITY_MIRROR_JPEG_QUALITY = 0.52
export const CLARITY_MIRROR_MIN_INTERVAL_MS = 1200
export const CLARITY_MIRROR_ACTIVE_WINDOW_MS = 3000
export const CLARITY_MIRROR_STARTUP_DELAYS_MS = [500, 1800] as const
/** Stay well under Microsoft Clarity's 10 MB per-page PlaybackBytesLimit. */
export const CLARITY_MIRROR_MAX_BYTES = 3_500_000

export type ClarityCanvasMirrorOptions = {
  maxDim?: number
  quality?: number
  minIntervalMs?: number
  activeWindowMs?: number
  startupDelaysMs?: readonly number[]
  maxBytes?: number
  /** Override Clarity detection (useful for unit tests). */
  force?: boolean
  now?: () => number
  isHidden?: () => boolean
  createOffscreenCanvas?: () => HTMLCanvasElement
}

export type ClarityCanvasMirror = {
  /** Call immediately after WebGL renders a frame while the drawing buffer is still populated. */
  onAfterRender: () => void
  /** Force an immediate snapshot if within budget and canvas has non-zero dimensions. */
  captureNow: () => boolean
  dispose: () => void
}

export function isClarityAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.clarity === 'function'
}

export function createClarityCanvasMirror(
  sourceCanvas: HTMLCanvasElement,
  targetImg: HTMLImageElement,
  options: ClarityCanvasMirrorOptions = {},
): ClarityCanvasMirror {
  // Native canvas replay is more reliable than a downscaled JPEG mirror. Keep
  // forced captures for tests, but never install a gameplay mirror in production.
  const enabled = options.force === true
  if (!enabled || typeof document === 'undefined') {
    return { onAfterRender: () => {}, captureNow: () => false, dispose: () => {} }
  }

  const maxDim = options.maxDim ?? CLARITY_MIRROR_MAX_DIM
  const quality = options.quality ?? CLARITY_MIRROR_JPEG_QUALITY
  const minIntervalMs = options.minIntervalMs ?? CLARITY_MIRROR_MIN_INTERVAL_MS
  const activeWindowMs = options.activeWindowMs ?? CLARITY_MIRROR_ACTIVE_WINDOW_MS
  const startupDelaysMs = options.startupDelaysMs ?? CLARITY_MIRROR_STARTUP_DELAYS_MS
  const maxBytes = options.maxBytes ?? CLARITY_MIRROR_MAX_BYTES
  const now = options.now ?? (() => performance.now())
  const isHidden = options.isHidden ?? (() => false)

  const offscreen = options.createOffscreenCanvas
    ? options.createOffscreenCanvas()
    : document.createElement('canvas')
  const ctx = offscreen.getContext('2d')
  if (!ctx) {
    return { onAfterRender: () => {}, captureNow: () => false, dispose: () => {} }
  }

  const mountedAt = now()
  let startupIndex = 0
  let lastCaptureAt = -Infinity
  let lastInteractionAt = -Infinity
  let pointerHeld = false
  let keysHeld = 0
  let totalBytes = 0
  let lastDataUrl = ''
  let disposed = false

  const markInteraction = () => {
    lastInteractionAt = now()
  }
  const onPointerDown = () => {
    pointerHeld = true
    markInteraction()
  }
  const onPointerUp = () => {
    pointerHeld = false
    markInteraction()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.repeat) keysHeld += 1
    markInteraction()
  }
  const onKeyUp = () => {
    keysHeld = Math.max(0, keysHeld - 1)
    markInteraction()
  }
  const onBlur = () => {
    pointerHeld = false
    keysHeld = 0
  }

  const win = typeof window !== 'undefined' ? window : null
  if (win) {
    win.addEventListener('pointerdown', onPointerDown, { passive: true })
    win.addEventListener('pointermove', markInteraction, { passive: true })
    win.addEventListener('pointerup', onPointerUp, { passive: true })
    win.addEventListener('pointercancel', onPointerUp, { passive: true })
    win.addEventListener('touchstart', onPointerDown, { passive: true })
    win.addEventListener('touchmove', markInteraction, { passive: true })
    win.addEventListener('touchend', onPointerUp, { passive: true })
    win.addEventListener('touchcancel', onPointerUp, { passive: true })
    win.addEventListener('wheel', markInteraction, { passive: true })
    win.addEventListener('keydown', onKeyDown, { passive: true })
    win.addEventListener('keyup', onKeyUp, { passive: true })
    win.addEventListener('blur', onBlur)
  }

  const capture = (timestamp: number): boolean => {
    if (disposed || totalBytes >= maxBytes || isHidden()) return false
    const srcW = sourceCanvas.width
    const srcH = sourceCanvas.height
    if (srcW <= 0 || srcH <= 0) return false

    const scale = Math.min(1, maxDim / Math.max(srcW, srcH))
    const width = Math.max(1, Math.round(srcW * scale))
    const height = Math.max(1, Math.round(srcH * scale))
    if (offscreen.width !== width) offscreen.width = width
    if (offscreen.height !== height) offscreen.height = height

    try {
      ctx.drawImage(sourceCanvas, 0, 0, width, height)
      const dataUrl = offscreen.toDataURL('image/jpeg', quality)
      if (!dataUrl || dataUrl === 'data:,' || dataUrl === lastDataUrl) {
        lastCaptureAt = timestamp
        return false
      }
      if (totalBytes + dataUrl.length > maxBytes) {
        totalBytes = maxBytes
        return false
      }
      lastDataUrl = dataUrl
      lastCaptureAt = timestamp
      totalBytes += dataUrl.length
      targetImg.src = dataUrl
      targetImg.hidden = false
      return true
    } catch {
      return false
    }
  }

  const onAfterRender = () => {
    if (disposed || totalBytes >= maxBytes || isHidden()) return
    const timestamp = now()

    let shouldCapture = false
    if (startupIndex < startupDelaysMs.length && timestamp - mountedAt >= startupDelaysMs[startupIndex]) {
      startupIndex += 1
      shouldCapture = true
    } else if (
      timestamp - lastCaptureAt >= minIntervalMs &&
      (pointerHeld || keysHeld > 0 || timestamp - lastInteractionAt <= activeWindowMs)
    ) {
      shouldCapture = true
    }

    if (shouldCapture) {
      capture(timestamp)
    }
  }

  const dispose = () => {
    if (disposed) return
    disposed = true
    if (win) {
      win.removeEventListener('pointerdown', onPointerDown)
      win.removeEventListener('pointermove', markInteraction)
      win.removeEventListener('pointerup', onPointerUp)
      win.removeEventListener('pointercancel', onPointerUp)
      win.removeEventListener('touchstart', onPointerDown)
      win.removeEventListener('touchmove', markInteraction)
      win.removeEventListener('touchend', onPointerUp)
      win.removeEventListener('touchcancel', onPointerUp)
      win.removeEventListener('wheel', markInteraction)
      win.removeEventListener('keydown', onKeyDown)
      win.removeEventListener('keyup', onKeyUp)
      win.removeEventListener('blur', onBlur)
    }
    offscreen.width = 0
    offscreen.height = 0
  }

  return {
    onAfterRender,
    captureNow: () => capture(now()),
    dispose,
  }
}

/**
 * Mirrors an R3F WebGL canvas onto an underlying <img> right after each rendered frame so
 * Microsoft Clarity's DOM-based session replay can display the 3D scene behind the UI.
 */
export function ClarityR3FMirror({
  targetRef,
  enabled = true,
}: {
  targetRef: RefObject<HTMLImageElement | null>
  enabled?: boolean
}) {
  const gl = useThree(state => state.gl)

  useEffect(() => {
    if (!enabled) return
    const img = targetRef.current
    if (!img) return
    const mirror = createClarityCanvasMirror(gl.domElement, img)
    const unsubscribe = addAfterEffect(() => {
      mirror.onAfterRender()
    })
    return () => {
      unsubscribe()
      mirror.dispose()
    }
  }, [gl, targetRef, enabled])

  return null
}
