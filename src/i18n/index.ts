export { LanguageSwitcher } from './LanguageSwitcher'
export { useI18nStore, applyDocumentLocale } from './i18nStore'
export { useTranslation, t } from './useTranslation'
export {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  detectBrowserLocale,
  getLocaleMeta,
  getTranslations,
  isSupportedLocale,
} from './registry'
export type { LocaleCode, LocaleMeta, TranslationParams } from './types'
export type { TranslationKey, TranslationDict } from './locales/en'
