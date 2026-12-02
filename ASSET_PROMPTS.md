# Grocery asset generation prompts

These prompts are the reference catalog for the automated FAL pipeline in `scripts/generate-grocer-assets.mjs`. Generated clerk and decorative-rack assets are integrated, while the scene uses the original supplied ingredient models. `npm run assets:generate` creates 1024px isolated FLUX.1 Schnell references, converts them with Tripo 2.5, and limits each GLB to 5,000 faces. Run `npm run assets:optimize` afterward to produce WebP-textured Meshopt GLBs for the web.

Use the supplied cozy grocery reference image as a visual guide. `FAL_AI_KEY` is read from the ignored `.env`; never paste its value into prompts or client-side code.

## FAL: 3D models

Generate each object separately with a FAL text-to-3D or image-to-3D model that can produce textured GLB. For image-to-3D, first generate an isolated reference image using the shared prompt and the specific prompt below, then feed that image into the 3D model. Copy the **shared prompt plus one specific prompt** for each asset:

> Low-poly cozy 3D shopping-simulator game prop, isolated on a solid light-gray background, centered and fully visible, no floor, no text, no watermark. Warm Japanese matcha grocery aesthetic, rounded bevels, soft handcrafted shapes, clean recognizable silhouette. Natural warm diffuse colors, subtle wood grain and baked contact occlusion; matte porous wood and fruit, gentle diffuse highlights. Game-ready textured mesh, simple PBR materials, separate from other objects. Target fewer than 5,000 triangles, GLB export, compact baked textures. No dramatic cast shadow or background baked into the model.

For fruit, request soft, non-glossy skin (roughness 0.7–0.9); for glass, liquid, and ice request soft translucent-looking surfaces (roughness 0.15–0.3). Treat these as visual targets: model generators may not produce true subsurface scattering, transmission, or usable PBR maps. Avoid labels with tiny text. Ingredient models should be **one removable cluster without a shelf or crate**, so the app can represent each stock layer separately.

1. **Matcha bowl** — `public/assets/grocer/matcha.glb`  
   A shallow warm ceramic bowl filled with a soft mound of vivid green matcha powder, slightly irregular surface, no utensils.
2. **Green tea pile** — `public/assets/grocer/tea-leaves.glb`  
   A compact little pile of curled dried green tea leaves, layered leaf shapes in muted olive and sage greens, no bowl.
3. **Sugar cubes** — `public/assets/grocer/sugar.glb`  
   A small loose cluster of six rounded off-white sugar cubes, fine frosty grain and gentle irregularity.
4. **Strawberries** — `public/assets/grocer/berries.glb`  
   A small cluster of ripe red strawberries with green leafy crowns and subtle seeds, soft rounded toy-like shapes.
5. **Blueberries** — `public/assets/grocer/blueberries.glb`  
   A compact cluster of plump dusty-blue blueberries with small star-shaped crowns and a soft matte bloom.
6. **Bananas** — `public/assets/grocer/banana.glb`  
   A small connected bunch of curved golden-yellow bananas with short brown tips and gentle natural color variation.
7. **Mangoes** — `public/assets/grocer/mango.glb`  
   A cluster of three plump golden-orange mangoes, rounded asymmetrical forms and a small green leaf.
8. **Peaches** — `public/assets/grocer/peach.glb`  
   A cluster of three soft blush-pink and peach-colored peaches with subtle seam lines and small green leaves.
9. **Watermelons** — `public/assets/grocer/watermelon.glb`  
   A small cluster of two whole round watermelons, muted green rinds with subtle darker stripes, no cut pieces.
10. **Milk bottles** — `public/assets/grocer/milk.glb`  
    Three small rounded reusable milk bottles filled with creamy milk, pale caps and plain cream paper labels without text.
11. **Water bottles** — `public/assets/grocer/water.glb`  
    Three small rounded clear water bottles with pale blue caps and a hint of transparent blue liquid, no lettering.
12. **Ice bowl** — `public/assets/grocer/ice.glb`  
    A shallow ceramic bowl holding a small pile of rounded pale blue translucent ice cubes, frosty micro-facets.
13. **Honey jars** — `public/assets/grocer/honey.glb`  
    Three short round glass jars of golden amber honey with cream lids and blank paper labels, soft glass highlights.
14. **Tiered wooden display rack** — `public/assets/grocer/wooden-rack.glb`  
    An empty freestanding long tiered grocery display rack in warm natural wood, sturdy frame, two gently sloped open shelves and low lips, visible wood grain, no food, no signs.
15. **Wire shopping cart** — `public/assets/grocer/shopping-cart.glb`  
    An empty small wire grocery cart, open-top metal basket, rounded tubular frame, four wheels and warm wooden handle, recognizable side and front silhouette, no hands or groceries.

Export each as `.glb`. Inspect it in a glTF viewer or Blender: verify the triangle count is **below 5,000**, the mesh has a sensible scale and bottom-centered origin, textures are embedded, and there is no background plane or stray geometry. Decimate or rebake if needed; the prompt alone cannot guarantee the triangle count. Keep texture resolution modest (e.g. 512–1024 px) and inspect visual quality before deployment.

## Replicate: clerk, emblem, backdrop and icons

Use an image model such as Flux or Recraft. Save the clerk and emblem as PNG, and save the background as WebP. These are intended for future integration rather than automatically loaded assets.

- **Clerk** — `public/assets/grocer/shopkeeper.png`  
  > Friendly chibi matcha-grocery shopkeeper, full body and fully visible, facing camera, warm green apron over cream clothes, soft rounded 3D-like toy character, gentle smile, one hand raised in a welcoming wave, stylized natural materials and warm soft lighting, isolated on solid light-gray background, no counter, no text, no watermark.

  Remove the background and export a transparent PNG. This is a static sprite; it cannot provide a genuinely rigged waving animation. A rigged 3D model with separate arm/head bones would be needed for that.

- **Leaf emblem** — `public/assets/grocer/leaf-emblem.png`  
  > Single simple matcha-green leaf emblem, softly rounded Japanese café insignia, clean centered silhouette, flat illustration, no border, no text, isolated on a plain light background.

  Remove the background and export a transparent PNG for the noren and cart badge.

- **Optional store backdrop** — `public/assets/grocer/store-backdrop.webp`  
  > Wide cozy Japanese matcha grocery interior backdrop, warm wood, shoji windows with soft sunlight, hanging lanterns, green noren, shelves and plants, gentle painterly 3D-like game style, no people, no shopping cart, no text, no watermark, warm diffuse light.

### Thirteen plaque icons

For each item, combine the following shared prompt with the corresponding subject. Generate them individually, then use a Replicate background-removal model and export **transparent PNGs**. Inspect the alpha edges and crop with a little consistent padding; do not bake the cream plaque into the image.

> One small centered flat illustrated grocery icon for a cozy Japanese matcha shop, warm muted colors, simple friendly silhouette, subtle hand-painted texture, front view, isolated on a plain contrasting background, no plaque, no text, no watermark.

1. **Matcha Powder** — `public/assets/grocer/icons/matcha.png`: a small bowl of vivid green matcha powder.
2. **Green Tea Leaves** — `public/assets/grocer/icons/tea.png`: a few curled green tea leaves.
3. **Sugar Cubes** — `public/assets/grocer/icons/sugar.png`: three off-white sugar cubes.
4. **Strawberries** — `public/assets/grocer/icons/strawberry.png`: one red strawberry with green leaves.
5. **Blueberries** — `public/assets/grocer/icons/blueberry.png`: a small cluster of dusty-blue blueberries.
6. **Bananas** — `public/assets/grocer/icons/banana.png`: a small golden banana bunch.
7. **Mangoes** — `public/assets/grocer/icons/mango.png`: one golden-orange mango with a green leaf.
8. **Peaches** — `public/assets/grocer/icons/peach.png`: one blush-pink peach with a leaf.
9. **Watermelons** — `public/assets/grocer/icons/watermelon.png`: one small striped green watermelon.
10. **Milk Bottles** — `public/assets/grocer/icons/milk.png`: one cream milk bottle with a pale cap.
11. **Water Bottles** — `public/assets/grocer/icons/water.png`: one pale-blue water bottle.
12. **Ice Bowl** — `public/assets/grocer/icons/ice.png`: a small bowl of pale-blue ice cubes.
13. **Honey Jars** — `public/assets/grocer/icons/honey.png`: a golden honey jar with a cream lid.
