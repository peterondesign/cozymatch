import matchaBowlPng from './icons/matcha-bowl.png'
import basketPng from './icons/basket.png'
import sproutPng from './icons/sprout.png'
import bookPng from './icons/book.png'
import settingsPng from './icons/settings.png'
import profilePng from './icons/profile.png'
import trophyPng from './icons/trophy.png'
import lockPng from './icons/lock.png'

export const CORE_ICON_SET = [
  { id: 'matcha-bowl', label: 'Matcha Bowl', src: matchaBowlPng },
  { id: 'basket', label: 'Basket', src: basketPng },
  { id: 'sprout', label: 'Sprout', src: sproutPng },
  { id: 'book', label: 'Journal', src: bookPng },
  { id: 'settings', label: 'Settings', src: settingsPng },
  { id: 'profile', label: 'Profile', src: profilePng },
  { id: 'trophy', label: 'Trophy', src: trophyPng },
  { id: 'lock', label: 'Lock', src: lockPng },
] as const

export type CoreIconId = (typeof CORE_ICON_SET)[number]['id']

export function CoreIcon({
  id,
  size = 54,
  className = '',
}: {
  id: CoreIconId
  size?: number
  className?: string
}) {
  const item = CORE_ICON_SET.find(entry => entry.id === id) ?? CORE_ICON_SET[0]
  return (
    <img
      src={item.src}
      alt={item.label}
      width={size}
      height={size}
      className={`cozy-ui-core-icon-img ${className}`.trim()}
      draggable={false}
    />
  )
}

export function LayersIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.2L3.5 7.7L12 12.2L20.5 7.7L12 3.2Z"
        fill="#6b4226"
        stroke="#4a2b17"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M4.2 12.1L12 16.2L19.8 12.1"
        stroke="#5a361e"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.2 16.3L12 20.4L19.8 16.3"
        stroke="#4a2b17"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PlayIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5.2 3.7C5.2 2.85 6.13 2.33 6.86 2.77L16.3 8.47C17 8.9 17 9.92 16.3 10.35L6.86 16.05C6.13 16.49 5.2 15.97 5.2 15.12V3.7Z"
        fill="#fffef9"
      />
    </svg>
  )
}

export function ArrowLeftIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19 12H6M6 12L11.5 6.5M6 12L11.5 17.5"
        stroke="#5a3822"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CloseIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.8 6.8L17.2 17.2M17.2 6.8L6.8 17.2"
        stroke="#5a3822"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function MenuIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.5 7.2H18.5M5.5 12H18.5M5.5 16.8H18.5"
        stroke="#5a3822"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function CoinIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cozyCoinOuter" x1="6" y1="3" x2="26" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffe587" />
          <stop offset="55%" stopColor="#f4ba3f" />
          <stop offset="100%" stopColor="#cf8819" />
        </linearGradient>
        <linearGradient id="cozyCoinInner" x1="9" y1="7" x2="23" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffec9f" />
          <stop offset="100%" stopColor="#e5a428" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16.8" r="12.5" fill="#9a6010" opacity="0.55" />
      <circle cx="16" cy="15.6" r="12.5" fill="url(#cozyCoinOuter)" stroke="#b87414" strokeWidth="1.2" />
      <circle cx="16" cy="15.6" r="9.1" fill="url(#cozyCoinInner)" stroke="#d99722" strokeWidth="1.1" />
      <path
        d="M10.5 10.6C12.2 8.9 14.8 8.3 17.5 8.8"
        stroke="#fff9d8"
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  )
}

export function MoonIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cozyMoonGrad" x1="8" y1="4" x2="22" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffe37a" />
          <stop offset="65%" stopColor="#f5b83c" />
          <stop offset="100%" stopColor="#d9931c" />
        </linearGradient>
      </defs>
      <path
        d="M19.8 18.2C18.5 18.8 17 19.1 15.4 19C11.1 18.8 7.8 15.2 8.1 10.9C8.2 8.7 9.3 6.8 11 5.5C7.1 6.2 4.3 9.7 4.6 13.9C5 18.9 9.3 22.6 14.3 22.3C17.4 22.1 20 20.4 21.4 17.9C20.9 18 20.3 18.1 19.8 18.2Z"
        fill="url(#cozyMoonGrad)"
        stroke="#d6911c"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SunIcon({ size = 22 }: { size?: number }) {
  const rays = Array.from({ length: 8 }, (_, index) => {
    const angle = (index * Math.PI) / 4
    const x1 = 14 + Math.cos(angle) * 8
    const y1 = 14 + Math.sin(angle) * 8
    const x2 = 14 + Math.cos(angle) * 11
    const y2 = 14 + Math.sin(angle) * 11
    return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} />
  })

  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <g stroke="#d6911c" strokeWidth="1.8" strokeLinecap="round">{rays}</g>
      <circle cx="14" cy="14" r="5.6" fill="#f5b83c" stroke="#d6911c" strokeWidth="0.9" />
      <path d="M11.5 11.6C12.4 10.7 13.7 10.3 14.8 10.5" stroke="#fff1a6" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function StarIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cozyStarGrad" x1="6" y1="3" x2="22" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffe47a" />
          <stop offset="60%" stopColor="#f6b637" />
          <stop offset="100%" stopColor="#d68b18" />
        </linearGradient>
      </defs>
      <path
        d="M14 3.4L16.95 9.38L23.55 10.34L18.77 15L19.9 21.58L14 18.47L8.1 21.58L9.23 15L4.45 10.34L11.05 9.38L14 3.4Z"
        fill="url(#cozyStarGrad)"
        stroke="#cc8418"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CheckIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.2 8.4L6.4 11.6L12.8 4.8"
        stroke="#395619"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function LockSmallIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M5.6 8V5.9C5.6 4.02 7.12 2.5 9 2.5C10.88 2.5 12.4 4.02 12.4 5.9V8"
        stroke="#634028"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <rect x="3.8" y="7.5" width="10.4" height="8" rx="2.3" fill="#7a4e30" stroke="#57351f" strokeWidth="1" />
      <circle cx="9" cy="11.1" r="1.15" fill="#f9ecd7" />
      <path d="M9 11.8V13.4" stroke="#f9ecd7" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}
