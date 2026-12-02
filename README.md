# Cozy Matcha Grocer

A standalone, browser-based grocer prototype. Run `npm install` and `npm run dev`, then open `/grocer`. `npm run build` type-checks and builds the app; `npm test` checks cart and checkout behavior.

The opening screen uses the supplied `Grocer.webp` reference as a camera-matched visual shell. Clicking **Enter 3D shop**, or pressing a movement key, mounts the interactive React Three Fiber scene and begins loading its modular assets. This keeps the exact reference composition visible immediately and avoids showing procedural placeholders while the GLBs download.

Click an ingredient to add it. Use W/S or the up/down arrows to move, A/D or the left/right arrows to steer, and drag sideways to turn; vertical pitch remains locked. The on-screen D-pad provides the same movement controls. Press E or use Checkout. Each shelf has two layers of stock; removing an item from the cart animates it back to its shelf, while checkout depletes it until the next visit. The cart, stock, coins, and pantry persist in local browser storage. Prices and the starting balance are prototype values.

The **Leave shop** button opens `/park`, a simple green landscape. Shelves are restocked when you leave for the park, while the cart, coins and pantry remain saved for your return to `/grocer`. Reloading the shop alone does not restock it. Checkout completes in the shop so its coin animation remains visible.

The cart stops before the counter and opens its drawer on approach. Near the rear door, **Leave shop** glows gold; it remains available elsewhere in the shop. The cart is blocked by the main racks and shop boundaries.

The HUD uses custom responsive SVG controls: a cart-plus action on desktop and a touch-hand icon on mobile. The render pipeline uses half-resolution N8AO, selective bloom, warm image-based lightformers, window area lights, ACES tone mapping, physical food/glass materials, and a low-resolution blurred planar floor reflection. The cart itself is procedural so its wire bars remain crisp and predictable.

The scene uses every available ingredient GLB from `public/assets/grocer`; aisle racks and the first-person cart remain procedural so their silhouettes and performance stay controlled. Generated clerk and decorative-rack assets remain available for scene dressing. Cart miniatures use lightweight ingredient-specific geometry to avoid dark baked ground planes from some source models. The optional ingredient pipeline creates an isolated FLUX.1 Schnell reference, converts it with Tripo 2.5 at a hard 5,000-face limit, and then compresses embedded WebP textures and geometry with glTF Transform. Run `npm run assets:generate`, then `npm run assets:optimize`, to regenerate optional replacements; the generator reads `FAL_AI_KEY` only from the ignored `.env` and never ships credentials to Vite.

Models are hidden rather than showing mismatched temporary produce while their files load. Clicking a 3D cart item or its HUD row returns it to the shelf. Decorative jars are grouped behind the clerk; other supplied non-catalog models remain available as assets. Failed model loads are logged and show a procedural fallback. Fruit sheen and thickness provide a lightweight subsurface-style response; glass transmission is deliberately capped for mobile WebGL performance rather than using full ray-traced refraction.
