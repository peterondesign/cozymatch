import { useState } from 'react'
import type { CafeUpgrade } from './gameData'
import { UiImage } from '../visual-system/ui/Image'
import starterStandImg from '../visual-system/ui/assets/stands/starter-stand.png'
import matchaCafeImg from '../visual-system/ui/assets/stands/matcha-cafe.png'
import teaHouseImg from '../visual-system/ui/assets/stands/tea-house.png'
import hangingSignImg from '../visual-system/ui/assets/personalise/hanging-sign.png'
import lanternImg from '../visual-system/ui/assets/personalise/lantern.png'
import matchaBowlWhiskImg from '../visual-system/ui/assets/personalise/matcha-bowl-whisk.png'
import pinkFlowerImg from '../visual-system/ui/assets/personalise/pink-flower.png'
import stripedAwningImg from '../visual-system/ui/assets/personalise/striped-awning.png'

/** Renders of the real 3D decorations (scripts/render-decor-thumbnails.mjs), keyed by upgrade id. */
const DECOR_RENDERS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../visual-system/ui/assets/decor/*.png', { eager: true, import: 'default' }))
    .map(([file, url]) => [file.split('/').pop()!.replace('.png', ''), url]),
)

const PREVIEW_IMAGES: Partial<Record<CafeUpgrade['previewKind'], string>> = {
  'small-cafe': starterStandImg,
  'medium-cafe': matchaCafeImg,
  'large-cafe': teaHouseImg,
  stools: matchaBowlWhiskImg,
  'oak-tables': starterStandImg,
  'sakura-booths': pinkFlowerImg,
  lanterns: lanternImg,
  'fairy-lights': hangingSignImg,
  chandelier: stripedAwningImg,
  'matcha-ferns': matchaBowlWhiskImg,
  'hanging-ivy': hangingSignImg,
  'sakura-bonsai': pinkFlowerImg,
  'interior-lanterns': lanternImg,
  'interior-flower': pinkFlowerImg,
}

/** Shop artwork: decorations show a render of their real 3D component; café sizes use the studio stand art. */
export function UpgradePreviewArt({ kind, upgradeId }: { kind: CafeUpgrade['previewKind']; upgradeId?: string }) {
  const [fallback, setFallback] = useState(false)
  const src = (upgradeId && DECOR_RENDERS[upgradeId]) || PREVIEW_IMAGES[kind]
  if (!fallback && src) {
    return (
      <UiImage
        className="upg-art"
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFallback(true)}
        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 14, display: 'block' }}
      />
    )
  }
  switch (kind) {
    case 'interior-fern':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#eef4df" />
          {[54, 106].map((x, i) => (
            <g key={x}>
              <path d={`M${x} 68 Q${x - 26} 38 ${x - 16} 22 Q${x - 4} 38 ${x} 68`} fill={i ? '#85ad48' : '#6f9638'} />
              <path d={`M${x} 68 Q${x + 25} 40 ${x + 17} 23 Q${x + 4} 40 ${x} 68`} fill={i ? '#5c822b' : '#8db94f'} />
              <path d={`M${x - 16} 64 H${x + 16} L${x + 11} 88 H${x - 11} Z`} fill="#c47e45" stroke="#7d4a23" strokeWidth="2.5" />
            </g>
          ))}
        </svg>
      )
    case 'interior-toy':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#f8ecd2" />
          <ellipse cx="80" cy="90" rx="36" ry="7" fill="#d4b68c" />
          <circle cx="80" cy="54" r="25" fill="#f6f0dc" stroke="#b37b44" strokeWidth="3" />
          <path d="M60 38L68 20L78 36M100 38L92 20L82 36" fill="#f6f0dc" stroke="#b37b44" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="71" cy="53" r="3" fill="#4a301d" /><circle cx="89" cy="53" r="3" fill="#4a301d" />
          <path d="M74 66Q80 71 86 66" fill="none" stroke="#b37b44" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M106 52Q124 44 120 68" fill="none" stroke="#b37b44" strokeWidth="5" strokeLinecap="round" />
        </svg>
      )
    case 'small-cafe':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#f7ebd0" />
          <ellipse cx="80" cy="94" rx="52" ry="10" fill="#dcc294" opacity="0.6" />
          <rect x="38" y="42" width="84" height="48" rx="6" fill="#fff5df" stroke="#8a5a34" strokeWidth="3" />
          <rect x="48" y="54" width="34" height="24" rx="4" fill="#c7e2b3" stroke="#8a5a34" strokeWidth="2.5" />
          <rect x="90" y="54" width="22" height="36" rx="3" fill="#b77941" stroke="#6f4321" strokeWidth="2.5" />
          <path d="M32 46 L42 26 H118 L128 46 Z" fill="#79943d" stroke="#536b25" strokeWidth="3" />
          <path d="M32 46 Q42 54 52 46 Q62 54 72 46 Q82 54 92 46 Q102 54 112 46 Q120 54 128 46" fill="#6b8633" />
          <circle cx="80" cy="36" r="6" fill="#ffefb8" />
        </svg>
      )
    case 'medium-cafe':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#f5e6c5" />
          <ellipse cx="80" cy="96" rx="62" ry="10" fill="#d6b885" opacity="0.65" />
          <rect x="24" y="38" width="112" height="54" rx="6" fill="#fff6e3" stroke="#7d4e29" strokeWidth="3" />
          <rect x="34" y="52" width="38" height="26" rx="4" fill="#b9dba2" stroke="#7d4e29" strokeWidth="2.5" />
          <rect x="80" y="52" width="22" height="40" rx="3" fill="#b3733b" stroke="#683d1c" strokeWidth="2.5" />
          <rect x="108" y="52" width="20" height="24" rx="4" fill="#ffd98a" stroke="#7d4e29" strokeWidth="2.5" />
          <path d="M18 42 L30 20 H130 L142 42 Z" fill="#6e8c35" stroke="#4a6320" strokeWidth="3" />
          <circle cx="54" cy="24" r="5" fill="#ffd970" />
          <circle cx="106" cy="24" r="5" fill="#ffd970" />
          <circle cx="136" cy="84" r="9" fill="#7ea142" />
          <rect x="131" y="88" width="10" height="8" rx="2" fill="#a86a38" />
        </svg>
      )
    case 'large-cafe':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#f2e0ba" />
          <ellipse cx="80" cy="98" rx="68" ry="10" fill="#cca972" opacity="0.65" />
          <rect x="16" y="42" width="128" height="52" rx="6" fill="#fff7e6" stroke="#6f4321" strokeWidth="3" />
          <rect x="36" y="18" width="88" height="28" rx="5" fill="#fff3d6" stroke="#6f4321" strokeWidth="3" />
          <path d="M28 22 L42 8 H118 L132 22 Z" fill="#79943d" stroke="#4b6420" strokeWidth="3" />
          <path d="M10 46 L22 32 H138 L150 46 Z" fill="#688532" stroke="#4b6420" strokeWidth="3" />
          <rect x="26" y="54" width="32" height="26" rx="4" fill="#ffe194" stroke="#6f4321" strokeWidth="2.5" />
          <rect x="68" y="54" width="24" height="40" rx="3" fill="#b7753a" stroke="#6f4321" strokeWidth="2.5" />
          <rect x="102" y="54" width="32" height="26" rx="4" fill="#ffe194" stroke="#6f4321" strokeWidth="2.5" />
          <circle cx="80" cy="31" r="6" fill="#ffd15c" />
          <circle cx="20" cy="86" r="8" fill="#ffb8ce" />
          <circle cx="140" cy="86" r="8" fill="#ffb8ce" />
        </svg>
      )
    case 'stools':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#f8ecd2" />
          {[52, 108].map((x, idx) => (
            <g key={idx}>
              <ellipse cx={x} cy="88" rx="18" ry="5" fill="#d7b98b" />
              <line x1={x - 10} y1="54" x2={x - 13} y2="86" stroke="#8a572c" strokeWidth="4.5" strokeLinecap="round" />
              <line x1={x + 10} y1="54" x2={x + 13} y2="86" stroke="#8a572c" strokeWidth="4.5" strokeLinecap="round" />
              <line x1={x - 11} y1="73" x2={x + 11} y2="73" stroke="#b27943" strokeWidth="3.5" strokeLinecap="round" />
              <ellipse cx={x} cy="50" rx="18" ry="7" fill="#d9a15a" stroke="#7d4c24" strokeWidth="2.5" />
              <ellipse cx={x} cy="48" rx="14" ry="4.5" fill="#8fa858" />
            </g>
          ))}
        </svg>
      )
    case 'oak-tables':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#f7ebd0" />
          <ellipse cx="80" cy="90" rx="46" ry="8" fill="#d7b98b" />
          <rect x="44" y="46" width="72" height="10" rx="5" fill="#c78a47" stroke="#7a4c25" strokeWidth="2.5" />
          <rect x="75" y="56" width="10" height="30" rx="3" fill="#8f5b2f" />
          <rect x="60" y="83" width="40" height="6" rx="3" fill="#7a4c25" />
          <rect x="26" y="56" width="22" height="8" rx="3" fill="#a86d38" />
          <rect x="112" y="56" width="22" height="8" rx="3" fill="#a86d38" />
          <circle cx="80" cy="40" r="7" fill="#83a642" stroke="#536b25" strokeWidth="2" />
        </svg>
      )
    case 'sakura-booths':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#fbe9ea" />
          <rect x="26" y="48" width="108" height="36" rx="10" fill="#c48347" stroke="#784822" strokeWidth="2.5" />
          <rect x="34" y="56" width="92" height="18" rx="7" fill="#f7a8be" stroke="#c96f89" strokeWidth="2" />
          <circle cx="38" cy="30" r="14" fill="#ffc4d6" />
          <circle cx="56" cy="24" r="12" fill="#ffaec8" />
          <circle cx="122" cy="28" r="13" fill="#ffc4d6" />
        </svg>
      )
    case 'lanterns':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#3a2a24" />
          {[46, 80, 114].map((x, i) => (
            <g key={i}>
              <line x1={x} y1="0" x2={x} y2={26 + (i === 1 ? 10 : 0)} stroke="#d5a96b" strokeWidth="2.5" />
              <circle cx={x} cy={52 + (i === 1 ? 10 : 0)} r="24" fill="#ffcf6b" opacity="0.22" />
              <rect x={x - 13} y={32 + (i === 1 ? 10 : 0)} width="26" height="36" rx="11" fill="#ffe085" stroke="#c97f2c" strokeWidth="2.5" />
              <rect x={x - 9} y={29 + (i === 1 ? 10 : 0)} width="18" height="5" rx="2" fill="#6f4321" />
              <rect x={x - 9} y={66 + (i === 1 ? 10 : 0)} width="18" height="5" rx="2" fill="#6f4321" />
            </g>
          ))}
        </svg>
      )
    case 'fairy-lights':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#322838" />
          <path d="M10 34 Q80 74 150 34" fill="none" stroke="#c8a87a" strokeWidth="2.5" />
          <path d="M10 62 Q80 96 150 62" fill="none" stroke="#c8a87a" strokeWidth="2" opacity="0.7" />
          {[24, 48, 80, 112, 136].map((x, i) => {
            const y = 38 + Math.sin((i / 4) * Math.PI) * 18
            return (
              <g key={i}>
                <circle cx={x} cy={y + 5} r="13" fill="#ffe27a" opacity="0.26" />
                <circle cx={x} cy={y + 5} r="5.5" fill="#fff1a8" />
              </g>
            )
          })}
        </svg>
      )
    case 'chandelier':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#35251e" />
          <line x1="80" y1="0" x2="80" y2="34" stroke="#e0b25c" strokeWidth="3.5" />
          <ellipse cx="80" cy="54" rx="44" ry="12" fill="none" stroke="#e0b25c" strokeWidth="3.5" />
          {[42, 66, 94, 118].map((x, i) => (
            <g key={i}>
              <circle cx={x} cy="48" r="14" fill="#ffd966" opacity="0.25" />
              <rect x={x - 5} y="38" width="10" height="16" rx="5" fill="#fff0a6" />
            </g>
          ))}
        </svg>
      )
    case 'matcha-ferns':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#eef4df" />
          {[54, 106].map((x, i) => (
            <g key={i}>
              <ellipse cx={x} cy="88" rx="20" ry="5" fill="#c7d5a9" />
              <path d={`M${x} 60 Q${x - 24} 38 ${x - 16} 24 Q${x - 4} 38 ${x} 60`} fill="#6f9638" />
              <path d={`M${x} 60 Q${x + 24} 38 ${x + 16} 24 Q${x + 4} 38 ${x} 60`} fill="#85ad48" />
              <path d={`M${x} 60 Q${x} 26 ${x} 18 Q${x + 8} 36 ${x} 60`} fill="#5c822b" />
              <path d={`M${x - 14} 60 H${x + 14} L${x + 10} 86 H${x - 10} Z`} fill="#c47e45" stroke="#7d4a23" strokeWidth="2.5" />
            </g>
          ))}
        </svg>
      )
    case 'hanging-ivy':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#eef4df" />
          <rect x="0" y="10" width="160" height="10" fill="#8f5c31" />
          {[32, 64, 96, 128].map((x, i) => (
            <g key={i}>
              <path d={`M${x} 20 Q${x - 8} 48 ${x + 4} 78`} fill="none" stroke="#537a27" strokeWidth="2.5" />
              <circle cx={x - 5} cy="36" r="6" fill="#7da640" />
              <circle cx={x + 6} cy="52" r="7" fill="#6c9433" />
              <circle cx={x - 2} cy="70" r="6" fill="#8cb64e" />
            </g>
          ))}
        </svg>
      )
    case 'sakura-bonsai':
      return (
        <svg viewBox="0 0 160 110" className="upg-art" aria-hidden="true">
          <rect width="160" height="110" rx="14" fill="#f9ecec" />
          <ellipse cx="80" cy="92" rx="34" ry="7" fill="#d9c2b8" />
          <path d="M52 74 H108 L100 90 H60 Z" fill="#6f4d3b" stroke="#4d3224" strokeWidth="2.5" />
          <path d="M78 74 Q70 54 88 42 Q96 36 102 38" fill="none" stroke="#7a4c2a" strokeWidth="7" strokeLinecap="round" />
          <path d="M76 58 Q60 50 56 44" fill="none" stroke="#7a4c2a" strokeWidth="5" strokeLinecap="round" />
          <circle cx="56" cy="40" r="14" fill="#ffb8cf" />
          <circle cx="88" cy="30" r="16" fill="#ffa8c4" />
          <circle cx="106" cy="40" r="13" fill="#ffc8da" />
          <circle cx="72" cy="36" r="12" fill="#ffd4e3" />
        </svg>
      )
  }
}
