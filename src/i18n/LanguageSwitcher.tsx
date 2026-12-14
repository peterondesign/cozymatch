import { useEffect, useRef, useState } from 'react'
import { playSfx } from '../sfx'
import { useI18nStore } from './i18nStore'
import { SUPPORTED_LOCALES } from './registry'
import { useTranslation } from './useTranslation'
import type { LocaleCode } from './types'
import './languageSwitcher.css'

export function LanguageSwitcher() {
  const { t, locale, meta, setLocale } = useTranslation()
  const dismissed = useI18nStore(s => s.switcherDismissed)
  const dismissSwitcher = useI18nStore(s => s.dismissSwitcher)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (dismissed) return null

  const handleSelect = (code: LocaleCode) => {
    playSfx('menuSelect')
    setLocale(code)
    setOpen(false)
  }

  return (
    <div className="cozy-lang-switcher" ref={rootRef}>
      <div className={`cozy-lang-pill${open ? ' is-open' : ''}`}>
        <button
          type="button"
          className="cozy-lang-trigger"
          aria-label={t('lang.switcherAria')}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => {
            playSfx('menuSelect')
            setOpen(v => !v)
          }}
        >
          <svg className="cozy-lang-globe" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" />
            <ellipse cx="12" cy="12" rx="4.2" ry="9.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M3 12h18M4.5 7.5h15M4.5 16.5h15" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          <span className="cozy-lang-code">{meta.shortLabel}</span>
          <span className="cozy-lang-caret" aria-hidden="true">{open ? '▴' : '▾'}</span>
        </button>

        <button
          type="button"
          className="cozy-lang-dismiss"
          aria-label={t('lang.dismissAria')}
          title={t('lang.dismissHint')}
          onClick={() => {
            playSfx('menuBack')
            setOpen(false)
            dismissSwitcher()
          }}
        >
          ×
        </button>
      </div>

      {open && (
        <ul
          className="cozy-lang-menu"
          role="listbox"
          aria-label={t('lang.label')}
        >
          {SUPPORTED_LOCALES.map(item => {
            const active = item.code === locale
            return (
              <li key={item.code} role="option" aria-selected={active}>
                <button
                  type="button"
                  className={`cozy-lang-option${active ? ' is-active' : ''}`}
                  onClick={() => handleSelect(item.code)}
                >
                  <span className="cozy-lang-option-name">{item.nativeName}</span>
                  <span className="cozy-lang-option-region">{item.region}</span>
                  {active && <span className="cozy-lang-option-check" aria-hidden="true">✓</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
