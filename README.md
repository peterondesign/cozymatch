# Cozy Matcha Grocer

A standalone, browser-based grocer prototype. Run `npm install` and `npm run dev`, then open `/grocer`. `npm run build` type-checks and builds the app; `npm test` checks cart and checkout behavior.

The `/grocer` route opens the colorful code-built 3D shop; it no longer displays a static reference image first. Both `/grocer` and `/park` show a short code-drawn matcha preparation animation while the scene starts, with no opening-screen interaction required.

Click an ingredient to add it. Use W/S or the up/down arrows to move, A/D or the left/right arrows to steer, and drag to look around. The on-screen D-pad is always visible on desktop and touch screens. Keyboard controls remain available without instructions cluttering the HUD. Press E or use Checkout. The cart opens a receipt with item, quantity, unit price, line amount, and total columns. Each shelf has two layers of stock; removing an item from the cart animates it back to its shelf. The cart, stock, coins, and pantry persist in local browser storage and are shared between the grocer and park. Prices and the starting balance are prototype values.

Near the rear door, **Leave shop** fades to `/park`; the cart, stock, coins, and pantry remain saved when you return to `/grocer`. Checkout completes in the shop so its coin animation remains visible.

The cart stops before the counter and opens its drawer on approach. **Leave shop** appears near the rear door. The cart is blocked by the main racks and shop boundaries.

The HUD uses custom responsive SVG controls and the shop's matching compact cart controls. The render pipeline uses soft shadows, warm image-based lighting, ambient occlusion, selective bloom, and filmic tone mapping. The cart and produce are procedural so their shapes stay crisp and predictable.

The shopper wears white sleeves and a green apron, with continuous curved wrists and fingers wrapping the cart handle. Eight suspended grocery fixtures brighten at night alongside the warm lanterns. The developer day/night switch persists between scenes and selects the matching loader palette; `?night` starts a night preview.

### Matcha preparation loader

`src/MatchaLoader.tsx` is reusable for scene entry, including a future cafe scene. It waits for scene readiness and one 4.8-second preparation sequence, blocks gameplay input while visible, respects reduced motion, and offers reload on startup failure. The cafe scene itself is not implemented yet.

All six stages are original Canvas2D artwork in `src/matchaAnimation.ts`: gathering, sifting, whisking, pouring milk, latte art, and a steaming finished matcha. The live loader uses this renderer directly for crisp scaling. Matching looping GIFs are included at `public/assets/ui/matcha-loader-day.gif` and `public/assets/ui/matcha-loader-night.gif` (480 × 360, 72 frames each). No AI-generated images or external artwork are used for the loader.

To regenerate the GIFs, run the Vite dev server, then `python3 scripts/export-matcha-gifs.py http://127.0.0.1:5190`. The export helper requires Python Pillow, Playwright, and its Chromium browser.

The active grocer uses procedural produce, shelving, fixtures, and a first-person cart. Optional ingredient GLBs remain in `public/assets/grocer` for the React Three Fiber prototype. The asset pipeline creates isolated FLUX references, converts them with Tripo, and can compress embedded textures and geometry with glTF Transform. The generator reads `FAL_AI_KEY` only from the ignored `.env`; credentials are never sent to the browser.

The earlier React Three Fiber scene remains in `src/App.tsx` and `src/GrocerScene.tsx` as an inactive prototype. The live route uses `src/grocer3d/` and shares inventory, cart, coins, and pantry state with the park through `src/store.ts`.
