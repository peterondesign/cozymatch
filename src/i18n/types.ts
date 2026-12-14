export type LocaleCode = 'en' | 'fil' | 'zh-TW'

export type TextDirection = 'ltr' | 'rtl'

export interface LocaleMeta {
  /** Canonical BCP 47 locale code */
  code: LocaleCode
  /** Native display name (e.g. "繁體中文（台灣）", "Filipino") */
  nativeName: string
  /** English name for developer/accessibility reference */
  englishName: string
  /** Region / country label shown in selectors */
  region: string
  /** Compact code for the subtle top-right switcher pill */
  shortLabel: string
  /** Value for <html lang="..."> */
  htmlLang: string
  /** Text direction for future RTL locales */
  dir: TextDirection
  /** BCP 47 tag for Intl.NumberFormat */
  numberLocale: string
  /** Browser language prefixes that auto-match this locale */
  matchPrefixes: readonly string[]
}

export type TranslationParams = Record<string, string | number>
