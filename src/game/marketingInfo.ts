export type MarketingInfo = {
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  referrer: string | null
  deviceType: 'mobile' | 'tablet' | 'desktop'
  platform: 'ios_app' | 'crazygames' | 'ios' | 'android' | 'macos' | 'windows' | 'linux' | 'other'
  viewport: string
  locale: string | null
  timezone: string | null
}

type StoredAttribution = {
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  referrer: string | null
}

const STORAGE_KEY = 'cozymatch-marketing-v1'

function cleanParam(value: string | null, maxLen: number): string | null {
  const trimmed = (value ?? '').trim()
  return trimmed ? trimmed.slice(0, maxLen) : null
}

function detectDeviceType(ua: string, width: number): MarketingInfo['deviceType'] {
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    return 'tablet'
  }
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua) || width <= 760) {
    return 'mobile'
  }
  return 'desktop'
}

function detectPlatform(ua: string): MarketingInfo['platform'] {
  if (typeof window !== 'undefined') {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
    if (cap?.isNativePlatform?.()) return 'ios_app'
    const host = window.location.hostname.toLowerCase()
    if (host.includes('crazygames')) return 'crazygames'
  }
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  if (/android/i.test(ua)) return 'android'
  if (/macintosh|mac os x/i.test(ua)) return 'macos'
  if (/windows/i.test(ua)) return 'windows'
  if (/linux/i.test(ua)) return 'linux'
  return 'other'
}

function readStoredAttribution(): StoredAttribution | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredAttribution>
    return {
      utmSource: cleanParam(parsed.utmSource ?? null, 120),
      utmMedium: cleanParam(parsed.utmMedium ?? null, 120),
      utmCampaign: cleanParam(parsed.utmCampaign ?? null, 160),
      referrer: cleanParam(parsed.referrer ?? null, 300),
    }
  } catch {
    return null
  }
}

/**
 * Captures first-touch acquisition metadata (UTMs + external referrer) once per browser
 * before SPA navigation or reloads can strip query parameters.
 */
export function captureInitialMarketingInfo(): StoredAttribution {
  if (typeof window === 'undefined') {
    return { utmSource: null, utmMedium: null, utmCampaign: null, referrer: null }
  }

  const existing = readStoredAttribution()
  const params = new URLSearchParams(window.location.search)
  const utmSource = cleanParam(params.get('utm_source'), 120)
  const utmMedium = cleanParam(params.get('utm_medium'), 120)
  const utmCampaign = cleanParam(params.get('utm_campaign'), 160)

  let referrer: string | null = null
  try {
    const rawRef = (document.referrer ?? '').trim()
    if (rawRef) {
      const refUrl = new URL(rawRef)
      if (refUrl.hostname !== window.location.hostname) {
        referrer = cleanParam(`${refUrl.origin}${refUrl.pathname}`, 300)
      }
    }
  } catch {
    referrer = cleanParam(document.referrer, 300)
  }

  const next: StoredAttribution = {
    utmSource: existing?.utmSource ?? utmSource,
    utmMedium: existing?.utmMedium ?? utmMedium,
    utmCampaign: existing?.utmCampaign ?? utmCampaign,
    referrer: existing?.referrer ?? referrer,
  }

  if (!existing || utmSource || utmMedium || utmCampaign || referrer) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
  }

  return next
}

export function getMarketingInfo(): MarketingInfo {
  const attribution = captureInitialMarketingInfo()
  if (typeof window === 'undefined') {
    return {
      ...attribution,
      deviceType: 'desktop',
      platform: 'other',
      viewport: '0x0',
      locale: null,
      timezone: null,
    }
  }

  const ua = navigator.userAgent || ''
  const width = Math.round(window.innerWidth || 0)
  const height = Math.round(window.innerHeight || 0)
  let timezone: string | null = null
  try {
    timezone = cleanParam(Intl.DateTimeFormat().resolvedOptions().timeZone ?? null, 64)
  } catch {
    timezone = null
  }

  return {
    ...attribution,
    deviceType: detectDeviceType(ua, width),
    platform: detectPlatform(ua),
    viewport: `${width}x${height}`,
    locale: cleanParam(navigator.language ?? null, 32),
    timezone,
  }
}
