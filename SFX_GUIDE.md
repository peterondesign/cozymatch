# Cozy Matcha SFX Guide

All gameplay sound effects are synthesized procedurally via the Web Audio API in [`src/sfx.ts`](./src/sfx.ts) so the app stays lightweight, loads with zero audio network latency, and works offline.

## Sound Effects Inventory (10 SFX)

| # | SFX Key | Trigger / Action | Scene(s) | Synthesis Profile |
|---|---------|------------------|----------|-------------------|
| 1 | `addToCart` | Clicking an ingredient bin to toss it into the cart | Grocer | Rising sine pop (`520 → 780 Hz`, `90ms`) + warm triangle chime (`1040 → 1180 Hz`) |
| 2 | `removeFromCart` | Clicking an item in the cart or drawer to return it to the shelf | Grocer | Downward sine pluck (`480 → 260 Hz`, `110ms`) |
| 3 | `checkout` | Confirming checkout at the counter (`E`) | Grocer | 4-note triangle coin arpeggio (`E5 → A5 → C6 → E6`, `75ms` step) |
| 4 | `hoverItem` | Hovering over an ingredient bin on a shelf | Grocer | Soft marimba-like sine tick (`740 Hz`, `45ms`, low gain `0.025`) |
| 5 | `wave` | Pressing `F` or clicking **Wave** near park NPCs | Park | Cheerful two-note greeting (`D5→E5`, `G5→A5`) |
| 6 | `sitBench` | Pressing `E` or clicking a bench to sit down | Park | Warm low wooden settle (`190 → 115 Hz` triangle + `320 → 240 Hz` sine) |
| 7 | `standUp` | Pressing `E` or moving to stand up from a bench | Park | Light upward cloth rise (`220 → 390 Hz`, `120ms`) |
| 8 | `footstepGrass` | Walking on park grass (throttled `270ms`) | Park | Soft muffled low sine brush (`115–145 Hz`, `60ms`) |
| 9 | `footstepBridge` | Walking across the wooden arched bridge | Park | Warm hollow wooden plank knock (`215–255 Hz` triangle + harmonic overtone) |
| 10 | `footstepRoad` | Walking on the dirt plaza & park paths | Park | Crisp light gravel/dirt tap (`310–385 Hz`, `45ms`) |
| 11 | `portalEnter` | Entering the Grocer, Matcha Café, or Garden portal (`E`) | Park | 3-note warm door windbell (`C5 → E5 → G5`, `280ms` decay) |
| 12 | `uiClick` | Toggling cart drawer, dev controls, or modal buttons | Park & Grocer | Crisp tactile triangle click (`680 → 520 Hz`, `40ms`) |

## Usage

```ts
import { playSfx } from './sfx'

playSfx('addToCart')
playSfx('wave')
```

`AudioContext` is created lazily on the first user gesture and automatically resumes if suspended by browser autoplay policy.
