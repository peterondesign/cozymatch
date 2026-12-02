# Cozy Matcha Grocer

A standalone, browser-based grocer prototype. Run `npm install` and `npm run dev`, then open `/grocer`. `npm run build` type-checks and builds the app; `npm test` checks cart and checkout behavior.

The opening screen uses the supplied `Grocer.webp` reference as a camera-matched visual shell. Clicking **Enter 3D shop**, or pressing a movement key, mounts the interactive React Three Fiber scene and begins loading its modular assets. This keeps the exact reference composition visible immediately and avoids showing procedural placeholders while the GLBs download.

Click an ingredient to add it. Use W/S or the up/down arrows to move, A/D or the left/right arrows to steer, and drag to look around; the on-screen D-pad provides the same movement controls. Press E or use Checkout. Each shelf has two layers of stock; removing an item from the cart animates it back to its shelf, while checkout depletes it until the next visit. The cart, stock, coins, and pantry persist in local browser storage. Prices and the starting balance are prototype values.

The **Leave shop** button opens `/park`, a simple green landscape. Shelves are restocked when you leave for the park, while the cart, coins and pantry remain saved for your return to `/grocer`. Reloading the shop alone does not restock it. Checkout completes in the shop so its coin animation remains visible.

The cart stops before the counter and opens its drawer on approach. Near the rear door, **Leave shop** glows gold; it remains available elsewhere in the shop. The cart is blocked by the main racks and shop boundaries.

The scene loads the supplied GLB ingredient models, including miniatures in the cart and animations. Models are hidden rather than showing mismatched temporary produce while their files load. Clicking a 3D cart item or its HUD row returns it to the shelf. Decorative jars are grouped behind the clerk; other supplied non-catalog models remain available as assets. Sugar, the clerk, cart and racks remain procedural; plaques use emoji. Failed model loads are logged and show a procedural fallback. See [asset prompts and destination paths](./ASSET_PROMPTS.md) for assets still to generate. No API credentials are used by the browser. The warm lighting uses cached soft shadow maps and a low-cost glossy floor sheen instead of rendering a second reflective scene every frame; true subsurface scattering and refractive or transparent shadows are not implemented.

The supplied blueberry, tea-leaf and ice models exceed the original 5,000-triangle target. Some supplied models contain a baked dark ground plane, which is partially hidden in the shelf displays rather than removed from the source files.
