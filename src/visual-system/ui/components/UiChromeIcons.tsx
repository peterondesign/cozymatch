export function BackButton({ onClick, label = 'Back' }: { onClick?: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="cozy-ui-back-btn" aria-label={label} title={label}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#462b19" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
    </button>
  )
}

export function LeafSproutIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="leafGradLeft" x1="6" y1="20" x2="18" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#688f34" />
          <stop offset="50%" stopColor="#87b347" />
          <stop offset="100%" stopColor="#a9d263" />
        </linearGradient>
        <linearGradient id="leafGradRight" x1="16" y1="22" x2="28" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5d822c" />
          <stop offset="60%" stopColor="#7ba53c" />
          <stop offset="100%" stopColor="#9fc857" />
        </linearGradient>
      </defs>
      <path
        d="M15 28C15 28 15.5 22 17.5 17.5C19.5 13 24 8 28 8C28 12 26 18.5 21 21.5C18.5 23 16.5 26 15 28Z"
        fill="url(#leafGradRight)"
        stroke="#47691d"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M15 28C14.5 24 12.5 19 8.5 16C4.5 13 3.5 7.5 4 6C7 6 12 8 15 13.5C16.5 16 16.5 22 15 28Z"
        fill="url(#leafGradLeft)"
        stroke="#47691d"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PaintbrushIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="brushWood" x1="12" y1="20" x2="28" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ad7549" />
          <stop offset="100%" stopColor="#7a4b27" />
        </linearGradient>
        <linearGradient id="brushTip" x1="6" y1="26" x2="14" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8cb748" />
          <stop offset="100%" stopColor="#5d852a" />
        </linearGradient>
      </defs>
      <path d="M26 6C28 4 30 5 29 8L19 18L14 13L24 3C25 4 26 6 26 6Z" fill="url(#brushWood)" stroke="#593417" strokeWidth="1" />
      <path d="M14 13L19 18L15 21C13.5 22.5 11 23 9 22L10 20L14 13Z" fill="#cfab84" stroke="#684224" strokeWidth="1" />
      <path d="M9 22C7 21 6 23.5 5 25C4.5 26.5 5 27 6.5 27C8.5 27 10 24 11 22.5L9 22Z" fill="url(#brushTip)" stroke="#436519" strokeWidth="1" />
    </svg>
  )
}

export function SatchelIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="satchelGrad" x1="16" y1="8" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b67c4d" />
          <stop offset="60%" stopColor="#8f572c" />
          <stop offset="100%" stopColor="#6e3d1b" />
        </linearGradient>
      </defs>
      <rect x="7" y="10" width="18" height="17" rx="5" fill="url(#satchelGrad)" stroke="#532a10" strokeWidth="1.3" />
      <path d="M12 10V6.5C12 5.1 13.1 4 14.5 4H17.5C18.9 4 20 5.1 20 6.5V10" stroke="#71411f" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M7 15C10 17 22 17 25 15V13C25 11.5 23.5 10.5 22 10.5H10C8.5 10.5 7 11.5 7 13V15Z" fill="#a4693b" stroke="#532a10" strokeWidth="1.2" />
      <rect x="14" y="14" width="4" height="5" rx="1.5" fill="#f7d066" stroke="#946d1e" strokeWidth="1" />
    </svg>
  )
}

export function CoinBadgePill({ amount }: { amount: number | string }) {
  return (
    <div className="cozy-ui-coin-pill" aria-label={`${amount} coins`}>
      <span className="cozy-ui-coin-glyph">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="url(#coinOuterGrad)" stroke="#b67215" strokeWidth="1.2" />
          <circle cx="12" cy="12" r="7.2" fill="url(#coinInnerGrad)" stroke="#dc9322" strokeWidth="1" />
          <defs>
            <linearGradient id="coinOuterGrad" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffe581" />
              <stop offset="60%" stopColor="#f5b93d" />
              <stop offset="100%" stopColor="#cf8415" />
            </linearGradient>
            <linearGradient id="coinInnerGrad" x1="6" y1="4" x2="18" y2="20" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffeb99" />
              <stop offset="100%" stopColor="#e5a228" />
            </linearGradient>
          </defs>
        </svg>
      </span>
      <span className="cozy-ui-coin-amount">{amount}</span>
    </div>
  )
}

export function PriceTag({ amount }: { amount: number | string }) {
  return (
    <div className="cozy-ui-price-tag">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="#f4b83c" stroke="#b67215" strokeWidth="1.4" />
        <circle cx="12" cy="12" r="6.8" fill="#ffea94" stroke="#d58f1f" strokeWidth="1" />
      </svg>
      <span>{amount}</span>
    </div>
  )
}

export function WarningBadge() {
  return (
    <span className="cozy-ui-warning-badge" title="Low stock!">
      !
    </span>
  )
}

export function CheckmarkIcon({ size = 16, color = '#2f5114' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.2 8.5L6.5 11.8L13 4.5" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function LockIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M6 9V6C6 3.8 7.8 2 10 2C12.2 2 14 3.8 14 6V9" stroke="#7e746b" strokeWidth="2" strokeLinecap="round" />
      <rect x="4" y="8.5" width="12" height="9.5" rx="2.5" fill="#91877d" stroke="#6f655b" strokeWidth="1.2" />
      <circle cx="10" cy="12.5" r="1.3" fill="#dfd8d1" />
    </svg>
  )
}
