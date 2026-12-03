import type { Recipe, StepIconKind } from './recipes'

export function StepIcon({ kind }: { kind: StepIconKind }) {
  switch (kind) {
    case 'sifter':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <ellipse cx="15" cy="14" rx="10" ry="4.5" fill="#92b63f" stroke="#5a3c24" strokeWidth="2.2" />
          <path d="M5 14c1.5 6 18.5 6 20 0" fill="#d9dcc6" stroke="#5a3c24" strokeWidth="2.2" />
          <path d="M25 14l8-2" stroke="#5a3c24" strokeWidth="3" strokeLinecap="round" />
          <circle cx="12" cy="24" r="1.5" fill="#7da332" />
          <circle cx="16" cy="27" r="1.5" fill="#7da332" />
          <circle cx="19" cy="23" r="1.5" fill="#7da332" />
        </svg>
      )
    case 'kettle':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <rect x="10" y="13" width="16" height="14" rx="6" fill="#d8e9ef" stroke="#5a3c24" strokeWidth="2.2" />
          <path d="M10 18L4 14l2 6 4 2" fill="#8d7968" stroke="#5a3c24" strokeWidth="2" strokeLinejoin="round" />
          <path d="M26 16c4 0 4 8 0 8" fill="none" stroke="#5a3c24" strokeWidth="2.2" />
          <rect x="13" y="9" width="10" height="4" rx="2" fill="#6d5642" />
        </svg>
      )
    case 'whisk':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <rect x="14" y="6" width="8" height="10" rx="2.5" fill="#e5bd69" stroke="#5a3c24" strokeWidth="2" />
          <path d="M14 16c-4 6-3 12 0 14h8c3-2 4-8 0-14z" fill="#f3d485" stroke="#5a3c24" strokeWidth="2" />
          <path d="M16 17v12M18 17v12M20 17v12" stroke="#9d7330" strokeWidth="1.4" />
        </svg>
      )
    case 'bowl':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M5 15c1 13 25 13 26 0z" fill="#899668" stroke="#5a3c24" strokeWidth="2.2" />
          <ellipse cx="18" cy="15" rx="13" ry="4.5" fill="#9bc248" stroke="#5a3c24" strokeWidth="2.2" />
        </svg>
      )
    case 'honey':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <rect x="9" y="13" width="18" height="16" rx="5" fill="#f0b434" stroke="#5a3c24" strokeWidth="2.2" />
          <rect x="12" y="9" width="12" height="4" rx="1.5" fill="#b77b3f" stroke="#5a3c24" strokeWidth="2" />
          <path d="M13 20h10" stroke="#fff4c4" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )
    case 'strawberry':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M18 30c-7-4-11-11-9-17 1.5-4 6-4 9-2 3-2 7.5-2 9 2 2 6-2 13-9 17z" fill="#df4c4c" stroke="#5a3c24" strokeWidth="2.2" />
          <path d="M12 11l6 3 6-3-3-4-3 2-3-2z" fill="#6f9c3b" stroke="#5a3c24" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="15" cy="19" r="1.1" fill="#ffe8a4" />
          <circle cx="21" cy="19" r="1.1" fill="#ffe8a4" />
          <circle cx="18" cy="24" r="1.1" fill="#ffe8a4" />
        </svg>
      )
    case 'blueberry':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="14" cy="22" r="7" fill="#5269b0" stroke="#3a4575" strokeWidth="2" />
          <circle cx="23" cy="20" r="6.5" fill="#465c9e" stroke="#3a4575" strokeWidth="2" />
          <circle cx="18" cy="14" r="6" fill="#627ac4" stroke="#3a4575" strokeWidth="2" />
          <circle cx="16" cy="12" r="1.6" fill="#b7c8ff" />
        </svg>
      )
    case 'milk':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M12 12l2-5h8l2 5v16a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3z" fill="#fff7e6" stroke="#5a3c24" strokeWidth="2.2" />
          <path d="M12 17h12" stroke="#d9ccb0" strokeWidth="2" />
        </svg>
      )
    case 'ice':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <rect x="7" y="14" width="13" height="13" rx="3" transform="rotate(-10 13 20)" fill="#c9eff7" stroke="#5a8899" strokeWidth="2" />
          <rect x="16" y="10" width="13" height="13" rx="3" transform="rotate(12 22 16)" fill="#e3f8fc" stroke="#5a8899" strokeWidth="2" />
        </svg>
      )
    case 'pour':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M7 11c4-4 12-4 15 1l-7 7c-5-2-9-4-8-8z" fill="#7c8f59" stroke="#5a3c24" strokeWidth="2" />
          <path d="M20 14c4 4 5 9 5 15" fill="none" stroke="#85b539" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )
    case 'leaf':
      return (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <path d="M9 27C8 15 16 8 28 8c0 12-7 20-19 19z" fill="#89ad42" stroke="#5a3c24" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M9 27L22 14" stroke="#f2f6c8" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )
  }
}

export function DrinkBadgeSvg({ recipe }: { recipe: Recipe }) {
  if (recipe.vessel === 'bowl') {
    return (
      <svg className="drink-badge-svg" viewBox="0 0 72 72" aria-hidden="true">
        <ellipse cx="36" cy="58" rx="22" ry="5" fill="#5a3a2222" />
        <path d="M12 31c2 26 46 26 48 0z" fill="#848f66" stroke="#4f3b28" strokeWidth="2.6" />
        <ellipse cx="36" cy="31" rx="24" ry="8" fill="#c4caa7" stroke="#4f3b28" strokeWidth="2.6" />
        <ellipse cx="36" cy="31.5" rx="19" ry="5.5" fill={recipe.baseColor} />
        <ellipse cx="36" cy="31" rx="13" ry="3.2" fill={recipe.accentColor} opacity="0.7" />
        <path d="M28 19c-2-4 2-7 0-11M37 17c-2-4 2-7 0-11M45 20c-2-4 2-7 0-11" fill="none" stroke="#b9ad90" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg className="drink-badge-svg" viewBox="0 0 72 72" aria-hidden="true">
      <ellipse cx="36" cy="63" rx="18" ry="4" fill="#5a3a2222" />
      <path d="M19 15h34l-4 45H23z" fill={recipe.layerColor ?? '#fff5e0'} />
      <path d="M22 45h28l-1.3 15H23.3z" fill={recipe.baseColor} />
      <path d="M19.5 19h33l-1.4 16H20.9z" fill={recipe.accentColor} />
      <rect x="26" y="22" width="8" height="8" rx="2" fill="#e5f8ff" opacity="0.75" />
      <rect x="38" y="24" width="8" height="8" rx="2" fill="#e5f8ff" opacity="0.75" />
      <path d="M19 15h34l-4 45H23z" fill="none" stroke="#5a4534" strokeWidth="2.6" strokeLinejoin="round" />
      <ellipse cx="36" cy="15" rx="17" ry="3.5" fill="none" stroke="#5a4534" strokeWidth="2.2" />
    </svg>
  )
}
