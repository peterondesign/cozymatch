import { describe, expect, it } from 'vitest'
import { en, type TranslationKey } from './locales/en'
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  detectBrowserLocale,
  getLocaleMeta,
  getTranslations,
  isSupportedLocale,
} from './registry'
import { useI18nStore } from './i18nStore'
import { t } from './useTranslation'

function extractPlaceholders(str: string): string[] {
  return Array.from(str.matchAll(/\{(\w+)\}/g), m => m[1]).sort()
}

describe('i18n localization system', () => {
  it('registers English, Filipino (Philippines), and Traditional Chinese (Taiwan)', () => {
    const codes = SUPPORTED_LOCALES.map(l => l.code)
    expect(codes).toContain('en')
    expect(codes).toContain('fil')
    expect(codes).toContain('zh-TW')
    expect(isSupportedLocale('fil')).toBe(true)
    expect(isSupportedLocale('zh-TW')).toBe(true)
    expect(isSupportedLocale('xx-XX')).toBe(false)
  })

  it('ensures 100% key coverage and matching placeholders across all registered locales', () => {
    const enKeys = Object.keys(en) as TranslationKey[]
    for (const meta of SUPPORTED_LOCALES) {
      const dict = getTranslations(meta.code)
      for (const key of enKeys) {
        const translated = dict[key]
        expect(translated, `Missing key "${key}" in locale "${meta.code}"`).toBeTruthy()
        expect(
          extractPlaceholders(translated),
          `Placeholder mismatch for "${key}" in locale "${meta.code}"`,
        ).toEqual(extractPlaceholders(en[key]))
      }
    }
  })

  it('auto-detects Philippines and Taiwan browser locales accurately', () => {
    expect(detectBrowserLocale(['fil-PH', 'en-US'])).toBe('fil')
    expect(detectBrowserLocale(['tl-PH'])).toBe('fil')
    expect(detectBrowserLocale(['tl'])).toBe('fil')
    expect(detectBrowserLocale(['zh-TW', 'en-US'])).toBe('zh-TW')
    expect(detectBrowserLocale(['zh-Hant-TW'])).toBe('zh-TW')
    expect(detectBrowserLocale(['zh-Hant'])).toBe('zh-TW')
    expect(detectBrowserLocale(['en-US'])).toBe('en')
    expect(detectBrowserLocale(['fr-FR'])).toBe(DEFAULT_LOCALE)
  })

  it('interpolates parameters cleanly in every locale', () => {
    expect(t('common.level', { level: 5 }, 'en')).toBe('Level 5')
    expect(t('common.level', { level: 5 }, 'fil')).toBe('Antas 5')
    expect(t('common.level', { level: 5 }, 'zh-TW')).toBe('等級 5')
  })

  it('updates locale and dismisses/restores the top-right switcher in store', () => {
    const store = useI18nStore.getState()
    store.setLocale('zh-TW')
    expect(useI18nStore.getState().locale).toBe('zh-TW')
    expect(getLocaleMeta(useI18nStore.getState().locale).htmlLang).toBe('zh-Hant-TW')

    store.dismissSwitcher()
    expect(useI18nStore.getState().switcherDismissed).toBe(true)

    store.showSwitcher()
    expect(useI18nStore.getState().switcherDismissed).toBe(false)

    store.setLocale('en')
  })
})
