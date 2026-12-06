# Cozy Matcha Grocer

A standalone, browser-based grocer prototype. Run `npm install` and `npm run dev`, then open `/grocer`. `npm run build` type-checks and builds the app; `npm test` checks cart and checkout behavior.

The `/grocer` route opens the colorful code-built 3D shop; it no longer displays a static reference image first. Both `/grocer` and `/park` show a short code-drawn matcha preparation animation while the scene starts, with no opening-screen interaction required.

Click an ingredient to add it. Use W/S or the up/down arrows to move, A/D or the left/right arrows to steer, and drag to look around. The on-screen D-pad is always visible on desktop and touch screens. Keyboard controls remain available without instructions cluttering the HUD. Press E or use Checkout. The cart opens a receipt with item, quantity, unit price, line amount, and total columns. Each shelf has two layers of stock; removing an item from the cart animates it back to its shelf. The cart, stock, coins, and pantry persist in local browser storage and are shared between the grocer and park. Prices and the starting balance are prototype values.

Near the rear door, **Leave shop** fades to `/park`; the cart, stock, coins, and pantry remain saved when you return to `/grocer`. Checkout completes in the shop so its coin animation remains visible.

The cart stops before the counter and opens its drawer on approach. **Leave shop** appears near the rear door. The cart is blocked by the main racks and shop boundaries.

The grocer and park share `src/SceneHud.tsx`, with matching coin styling and responsive controls. The grocer retains its cart receipt and checkout; the park retains its eight-direction D-pad, contextual actions, and grocer link. The render pipeline uses soft shadows, warm image-based lighting, ambient occlusion, selective bloom, and filmic tone mapping. The cart and produce are procedural so their shapes stay crisp and predictable.

The shopper wears white sleeves and a green apron, with continuous curved wrists and fingers wrapping the cart handle. Eight suspended grocery fixtures brighten at night alongside the warm lanterns. The developer day/night switch persists between scenes and selects the matching loader palette; `?night` starts a night preview.

### Developer lighting controls

Open the collapsed **Dev · Grocer** or **Dev · Park** panel in the upper-left corner. It is available in development or with `?dev`. Switch day/night, adjust exposure, sunlight, ambient light, reflections, lamp brightness, saturation and contrast, or choose sun, ambient and fog colors. Controls update the rendered scene live without rebuilding scenery. Adjustments persist locally, separately for each scene and time of day; **Reset day/night** restores only the active profile. The park reference overlay control is inside this panel. Form controls do not trigger movement or gameplay shortcuts.

### Matcha preparation loader

`src/MatchaLoader.tsx` is reusable for scene entry, including a future cafe scene. It waits for scene readiness and one 4.8-second preparation sequence, blocks gameplay input while visible, respects reduced motion, and offers reload on startup failure. The cafe scene itself is not implemented yet.

All six stages are original Canvas2D artwork in `src/matchaAnimation.ts`: gathering, sifting, whisking, pouring milk, latte art, and a steaming finished matcha. The live loader uses this renderer directly for crisp scaling. Matching looping GIFs are included at `public/assets/ui/matcha-loader-day.gif` and `public/assets/ui/matcha-loader-night.gif` (480 × 360, 72 frames each). No AI-generated images or external artwork are used for the loader.

To regenerate the GIFs, run the Vite dev server, then `python3 scripts/export-matcha-gifs.py http://127.0.0.1:5190`. The export helper requires Python Pillow, Playwright, and its Chromium browser.

The active grocer uses procedural produce, shelving, fixtures, and a first-person cart. Optional ingredient GLBs remain in `public/assets/grocer` for the React Three Fiber prototype. The asset pipeline creates isolated FLUX references, converts them with Tripo, and can compress embedded textures and geometry with glTF Transform. The generator reads `FAL_AI_KEY` only from the ignored `.env`; credentials are never sent to the browser.

The live store lives in `src/visual-system/grocer/shop/` (mounted by `GrocerShop.tsx`) and shares inventory, cart, coins, and pantry state with the park through `src/store.ts`.

### Park conversations

Walk up to a park visitor and press **Wave** (or F). They wave back and come over, the camera moves in, and you have three decisions to make (tap a reply or press 1, 2, 3). Read the person: find common ground, then judge whether your café is welcome. The outcome sets a 60-second gold multiplier for the café (2×, 1.5×, 1× or 0.5×), shown beside your gold everywhere. See `docs/gameplay-specification.md` for the rules and `/visual-system/conversation` for the components.

### Park visits and seating

The bridge's wooden arch and actor elevation share the same height profile. It reaches a small raised landing with a visible force field and matching collision boundary; the surrounding water remains off limits. Falling petals and floating fireflies are removed, and the garden entrance no longer pulses.

All three wooden benches and the stone plaza seating support sitting and getting up. Seat height, forward clearance, skirt pose, and approach paths keep bodies clear of the furniture. NPCs reserve seats while approaching, release them after standing, and follow a fixed routine: visit the grocer, return to the park, rest on an available bench, and walk off the left edge before their next visit. Nearby greetings remain enabled; there is no random wandering.

### Eight rendering performance fixes

1. **Static park batching:** bake opaque scenery into vertex-colored material batches rather than submitting each flower, fence rail, or plank separately.
2. **Character/HUD isolation:** merge rigid character parts by material without freezing articulated joints, and memoize the scene so HUD context changes do not reconcile the entire diorama.
3. **Foliage geometry budget:** use smoothly shaded subdivision-2 foliage instead of subdivision 3, reducing canopy triangles by four times.
4. **Cached park shadows:** render static scenery shadows once; moving characters use soft contact blobs instead of rebuilding the entire shadow map every frame.
5. **Bounded postprocessing:** remove 4x postprocess multisampling, use half-resolution low-sample AO, and disable AO when the frame budget is exceeded while retaining bloom and tone mapping.
6. **Shared resolution governor:** both scenes target a 16.7ms frame budget, with sustained-load detection, cooldowns, slow recovery, and a 0.6-1.25 DPR range.
7. **Grocer lighting/reflection budget:** keep all eight visible overhead fixtures but light the aisles with four local lights rather than twelve. Refresh blurred floor reflections only on view/scene changes, at most once per 150ms for camera movement, using nine taps instead of 25.
8. **Remove gameplay stalls:** precompile grocer shaders and upload textures behind the loader; use cached bin bounds and dirty-only hover checks, a binary-heap path queue with precomputed NPC visit legs, and resize-only camera projection updates.

For repeatable frame-pacing validation, build the app and serve it with Vite preview, then run `python3 scripts/check-scene-performance.py <preview-url>`. It checks moving gameplay in both scenes, day and night, at desktop and mobile viewport sizes. Defaults require at least 58 average fps and a 95th-percentile frame interval of at most 20ms after warmup. Use `--case grocer-mobile-night` (repeatable) to target a case. Like the GIF exporter, this requires Python Playwright and Chromium. Actual 60fps performance remains dependent on hardware, browser, refresh rate, and other running applications; viewport emulation is not a physical phone benchmark.
