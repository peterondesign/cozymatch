import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_LOCALE, detectBrowserLocale, getLocaleMeta, isSupportedLocale } from './registry'
import type { LocaleCode } from './types'

interface I18nState {
  locale: LocaleCode
  switcherDismissed: boolean
  setLocale: (locale: LocaleCode) => void
  dismissSwitcher: () => void
  showSwitcher: () => void
}

export function applyDocumentLocale(locale: LocaleCode): void {
  if (typeof document === 'undefined') return
  const meta = getLocaleMeta(locale)
  document.documentElement.lang = meta.htmlLang
  document.documentElement.dir = meta.dir
}

export const useI18nStore = create<I18nState>()(
  persist(
    set => ({
      locale: detectBrowserLocale(),
      switcherDismissed: false,
      setLocale: locale => {
        const safe = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE
        applyDocumentLocale(safe)
        set({ locale: safe })
      },
      dismissSwitcher: () => set({ switcherDismissed: true }),
      showSwitcher: () => set({ switcherDismissed: false }),
    }),
    {
      name: 'cozy-i18n-v1',
      partialize: state => ({
        locale: state.locale,
        switcherDismissed: state.switcherDismissed,
      }),
      onRehydrateStorage: () => state => {
        applyDocumentLocale(state?.locale ?? DEFAULT_LOCALE)
      },
    },
  ),
)

// Apply initial <html lang> immediately on module load
applyDocumentLocale(useI18nStore.getState().locale)
