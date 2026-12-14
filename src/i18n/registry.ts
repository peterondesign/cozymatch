import { en, type TranslationDict } from './locales/en'
import { fil } from './locales/fil'
import { zhTW } from './locales/zh-TW'
import type { LocaleCode, LocaleMeta } from './types'

export const DEFAULT_LOCALE: LocaleCode = 'en'

/**
 * Single registry for all supported locales.
 * To add a new language (up to 20+), add a file in `./locales/<code>.ts`,
 * extend `LocaleCode` in `./types.ts`, and append an entry here + in `LOCALE_DICTS`.
 */
export const SUPPORTED_LOCALES: readonly LocaleMeta[] = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    region: 'Global',
    shortLabel: 'EN',
    htmlLang: 'en',
    dir: 'ltr',
    numberLocale: 'en-US',
    matchPrefixes: ['en'],
  },
  {
    code: 'fil',
    nativeName: 'Filipino',
    englishName: 'Filipino',
    region: 'Pilipinas',
    shortLabel: 'FIL',
    htmlLang: 'fil-PH',
    dir: 'ltr',
    numberLocale: 'fil-PH',
    matchPrefixes: ['fil', 'tl'],
  },
  {
    code: 'zh-TW',
    nativeName: '繁體中文',
    englishName: 'Traditional Chinese',
    region: '台灣',
    shortLabel: '繁中',
    htmlLang: 'zh-Hant-TW',
    dir: 'ltr',
    numberLocale: 'zh-TW',
    matchPrefixes: ['zh-tw', 'zh-hant', 'zh-hk', 'zh-mo'],
  },
] as const

const LOCALE_DICTS: Record<LocaleCode, TranslationDict> = {
  en,
  fil,
  'zh-TW': zhTW,
}

export function isSupportedLocale(value: unknown): value is LocaleCode {
  return typeof value === 'string' && value in LOCALE_DICTS
}

export function getLocaleMeta(code: LocaleCode): LocaleMeta {
  return SUPPORTED_LOCALES.find(l => l.code === code) ?? SUPPORTED_LOCALES[0]
}

export function getTranslations(code: LocaleCode): TranslationDict {
  return LOCALE_DICTS[code] ?? en
}

/**
 * Detects the best matching supported locale from browser/device preferences.
 * Checks `navigator.languages` in priority order, falling back to `DEFAULT_LOCALE`.
 */
export function detectBrowserLocale(languages?: readonly string[]): LocaleCode {
  const candidates = languages
    ?? (typeof navigator !== 'undefined'
      ? (navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : [])
      : [])

  for (const raw of candidates) {
    const lower = raw.toLowerCase().trim()
    if (!lower) continue
    // Check non-default locales first with specific prefixes, then fallback to general matches
    for (const meta of SUPPORTED_LOCALES) {
      if (meta.matchPrefixes.some(prefix => lower === prefix || lower.startsWith(`${prefix}-`))) {
        return meta.code
      }
    }
  }
  return DEFAULT_LOCALE
}
