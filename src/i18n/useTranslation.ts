import { useCallback } from 'react'
import { useI18nStore } from './i18nStore'
import { en, type TranslationKey } from './locales/en'
import { getLocaleMeta, getTranslations } from './registry'
import type { LocaleCode, TranslationParams } from './types'

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const val = params[key]
    return val === undefined ? `{${key}}` : String(val)
  })
}

/**
 * Standalone translation function for non-React modules (stores, imperative scripts, etc.).
 */
export function t(key: TranslationKey, params?: TranslationParams, locale?: LocaleCode): string {
  const activeLocale = locale ?? useI18nStore.getState().locale
  const dict = getTranslations(activeLocale)
  const raw = dict[key] ?? en[key] ?? key
  return interpolate(raw, params)
}

/**
 * React hook subscribing to the active locale.
 */
export function useTranslation() {
  const locale = useI18nStore(s => s.locale)
  const setLocale = useI18nStore(s => s.setLocale)
  const meta = getLocaleMeta(locale)

  const translate = useCallback(
    (key: TranslationKey, params?: TranslationParams) => t(key, params, locale),
    [locale],
  )

  const formatNumber = useCallback(
    (value: number) => value.toLocaleString(meta.numberLocale),
    [meta.numberLocale],
  )

  return {
    t: translate,
    locale,
    meta,
    setLocale,
    formatNumber,
  }
}
