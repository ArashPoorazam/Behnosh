# Showcase product assets

Rebuild the featured products with `npm run assets:showcase` from the repository root. Blender, Node and the existing npm dependencies are required. The script skips unchanged products using source + recipe + generator hashes, including the can atlas and geometry module. Optimization writes self-contained GLBs and transparent WebP posters to `apps/web/public/assets/showcase`.

- `scripts/showcase-products.json`: product source, kind and bottle projection settings. Legacy can label bounds are retained for reference.
- `scripts/build-showcase.py`: batch generation, bottle photo projection, studio lighting and poster rendering.
- `scripts/can_geometry.py`: shared can profile, continuous cylindrical UVs, recessed stamped lid, rolled seams, pull tab and joined condensation mesh.
- `labels-v4/`: five refined 1774 × 887 front/back atlases, built-in image generation prompts, and the supplied lemon reference photos. Flavor identity also comes from the existing `source/` photos.
- `scripts/optimize-showcase.mjs`: welding, deduplication, embedded WebP textures, lightweight transparent posters and background compression.
- `source/`: unmodified product photographs supplied by the user. The tropical can reuses the existing project's original source photograph. Fresh source images can be read from `BEVERAGE_SOURCE_DIR` if they have not already been copied here.
- `antarctic.png`: generated backdrop, no generated branding or product artwork.
- `manifest.json`: generated runtime file-size report (ignored by Git).

The v4 cans use a continuous wrap instead of a small front-only photo decal. The front is centered at U=.25 and the back at U=.75, with smooth lacquer at the side seam and shoulders. The texture contains no retailer watermark or baked photographic reflections. Satin aluminium, polished rolled edges, clear varnish and transparent dew supply the material response. Each can has 13 meshes; all droplets share one mesh.

The artwork is an AI reconstruction for visual presentation, not manufacturer-approved production print. Small lettering, barcodes, nutrition values and flavor-specific rear declarations are inferred and must not be used as verified product information. The original supplied photos are preserved. Dimensions and hidden geometry remain inferred. Dadli flavor notes are illustrative, not ingredient or nutritional declarations.

`ProductStudio` supplies locally generated softbox reflections and balanced key/fill/rim lights to the product canvases without an external HDRI. Texture anisotropy is capped at 8×; showcase DPR is capped at 1.75. The v4 GLBs are approximately 880–916 KiB each with embedded WebP artwork; posters are 1000 × 1250. No per-frame React updates or continuous offscreen rendering were added.

To rebuild only these five cans:

```bash
BEVERAGE_PRODUCT_IDS=can-lemon,can-peach,can-black,can-tropical,can-pineapple npm run assets:showcase
```

Runtime scenes use demand loading near the viewport, suspend offscreen animation, and show static posters for reduced motion or WebGL failure. The glacier uses these model renders, with a foreground ice layer. Procedural fruit meshes and textures live in the frontend; they require no generated/downloaded image assets.

Original Blender projects and earlier asset versions remain preserved. Change the runtime version suffix in the asset builder and consumers when replacing assets after deployment because the application serves these URLs with immutable caching.

Git keeps the source photographs, Antarctic backdrop, build recipes, and optimized runtime assets. Intermediate GLBs, PNG product renders, hash caches, and the generated size report are ignored and can be rebuilt with the command above. Removing them from tracking leaves local copies on disk.
