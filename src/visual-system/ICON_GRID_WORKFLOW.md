# Generic icon grid workflow for the visual system

This workflow creates a reusable asset pipeline for any icon set. It is designed to generate a single PNG sheet from Replicate, crop it into individual PNG files, rename them consistently, and place the final assets in the project’s visual-system structure.

## Goal

Generate one icon grid, then split it into individual PNG assets that match the project’s visual language. The process works for menu icons, inventory icons, chip icons, button icons, or any generic UI set.

## 1) Set up the API token

Use the Replicate token in your environment:

```bash
export REPLICATE_API_TOKEN="your_token_here"
```

Or add it to the local project environment file:

```env
REPLICATE_API_TOKEN=your_token_here
```

## 2) Write a generic icon prompt

Keep the prompt broad enough to work for any set of icons while making the style consistent.

Example prompt:

```text
Create a clean, consistent icon set for a cozy game UI. Generate a single icon sheet in a grid layout with evenly spaced cells, soft rounded forms, friendly hand-painted textures, minimal detail, consistent visual weight, no text, no watermark, no border, transparent background or very light neutral background, polished game-ready UI style.
```

For a specific set, add the item names:

```text
Create a 4x4 icon grid for a cozy game visual system. Include: [icon name 1], [icon name 2], [icon name 3], [icon name 4], [icon name 5], [icon name 6], [icon name 7], [icon name 8], [icon name 9], [icon name 10], [icon name 11], [icon name 12], [icon name 13], [icon name 14], [icon name 15], [icon name 16]. Each icon must be centered in its own cell, consistent scale, same style, no text, no watermark, no border, transparent background, game UI ready.
```

## 3) Generate the icon sheet with Replicate

Use the requested model:

```text
openai/gpt-image-2.6-sunburst
```

Example API request:

```bash
curl -X POST "https://api.replicate.com/v1/models/openai/gpt-image-2.6-sunburst/predictions" \
  -H "Authorization: Bearer $REPLICATE_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "prompt": "Create a clean 4x4 icon sheet for a cozy game UI. Each icon is a small friendly illustration with soft rounded forms, consistent style, transparent background, no text, no watermark, evenly spaced cells, polished UI-ready icons.",
      "size": "1024x1024",
      "n": 1
    }
  }'
```

Save the returned result as a PNG master sheet:

```text
references/icons/icon-grid-master.png
```

## 4) Crop the grid into individual PNG files

After generation, crop each cell into its own file. The exact cell size depends on the generated sheet, but the workflow stays the same.

### Python example

```python
from PIL import Image

src = "references/icons/icon-grid-master.png"
out_dir = "references/icons/cropped"

img = Image.open(src).convert("RGBA")

# Tune these values based on your exported sheet
cell_w = 256
cell_h = 256
padding = 20

# Example: 4 columns x 4 rows
for row in range(4):
    for col in range(4):
        left = col * cell_w + padding
        top = row * cell_h + padding
        right = left + cell_w - (padding * 2)
        bottom = top + cell_h - (padding * 2)
        crop = img.crop((left, top, right, bottom))
        crop.save(f"{out_dir}/icon_{row}_{col}.png")
```

This yields a set of exported PNG tiles that are ready for naming and production use.

## 5) Rename into final semantic asset names

Rename each generated PNG to match the actual UI function rather than the index number.

Examples:

```text
play.png
pause.png
settings.png
back.png
inventory.png
shop.png
leaf.png
heart.png
sparkle.png
coin.png
clock.png
plus.png
minus.png
check.png
menu.png
```

Or for a more literal set:

```text
matcha-powder.png
tea-leaves.png
sugar-cubes.png
strawberry.png
blueberry.png
banana.png
mango.png
peach.png
watermelon.png
milk-bottle.png
water-bottle.png
ice-cubes.png
honey-jar.png
```

The important rule is: after cropping, rename the file to the real UI or game name, not to a generic index.

## 6) Put assets in the visual-system folder

Place the final PNGs inside the project’s visual-system structure, grouped by type.

Recommended structure:

```text
src/
  visual-system/
    ui/
      icons/
        settings.png
        back.png
        menu.png
        play.png
        check.png
    menu/
      chips/
      buttons/
      icons/
    grocer/
      icons/
    cafe/
      icons/
    garden/
      icons/
    park/
      icons/
    characters/
      icons/
```

If a set is generic, the simplest default is:

```text
src/visual-system/ui/icons/
```

## 7) Quality checks

Before using these files in the app:

- confirm all icons are PNG
- confirm there is no text, watermark, or border in the final files
- verify the background is transparent or neutral
- ensure icons are visually aligned in size and weight
- check crop bounds to avoid cropping off the icon edges
- rename them to semantic file names that match usage in code

## 8) Generic production workflow

Use this as a template for any icon batch:

1. define the icon list
2. generate a single grid sheet with Replicate using `openai/gpt-image-2.6-sunburst`
3. save the result as a PNG master sheet
4. crop each cell into a separate PNG
5. rename them semantically
6. place them under `src/visual-system/.../icons/`
7. import them into the relevant UI components

## 9) Recommended prompt template

```text
Create a single grid of [N x N] UI icons for a [style description]. Include: [icon A], [icon B], [icon C], [icon D], [icon E], [icon F], [icon G], [icon H]. Keep all icons in the same visual family, centered in their cells, consistent scale, soft rounded forms, minimal detail, no text, no watermark, no border, transparent background, polished game UI ready.
```

This keeps the workflow generic enough for any visual system while still producing clean, production-ready PNG icon batches.
