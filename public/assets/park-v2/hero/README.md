# Park hero models

Drop hand-made or purchased `.glb` files here and list them in `manifest.json`.
Listed models replace the procedural placeholders automatically; unlisted slots keep the placeholder.

```json
{ "grocer": "grocer.glb", "cherryTree": "cherry-tree.glb" }
```

## Slots

| Slot | What it is (see `public/assets/reference/park.webp`) | Scaled to height |
|---|---|---|
| `grocer` | Arched olive-green roof grocer, striped awning, glass front, lit produce crates inside, glowing leaf emblem | 4.6 m |
| `kiosk` | Small cedar matcha kiosk, pitched roof, glowing cup sign, striped awning, counter with barista | 3.4 m |
| `bridge` | Arched wooden footbridge, slatted deck, railings, 4 lantern posts (span ≈ 5.8 m) | 1.4 m |
| `garden` | Chunky rounded wooden fence plot (≈ 4 × 2.8 m) with rows of leafy plants | 0.85 m |
| `cherryTree` | Pink cherry blossom tree, soft clustered canopy | 4.9 m |
| `oakTree` | Round olive-green deciduous tree | 5.1 m |
| `bush` | Rounded leafy shrub | 1.1 m |
| `boulder` | Smooth grey rounded rock | 0.7 m |
| `bench` | Wooden slat park bench with dark iron frame (≈ 1.7 m long) | 0.95 m |
| `lamp` | Black vintage street lamp with warm lantern head | 2.7 m |

## Requirements

- glTF 2.0 binary (`.glb`), Y-up, front faces **+Z** (towards the camera), origin anywhere (models are re-centred and grounded automatically).
- Stylized / hand-painted look matching the reference; baked AO in the base colour is welcome.
- Emissive materials for lanterns, signs and windows so they glow at night.
- Budget: ≤ 30k triangles and ≤ 2048² textures per building, ≤ 8k triangles for trees and small props.
