# بهنوش · Behnosh

A working Persian RTL beverage showcase: scroll-choreographed real 3D products, product/pack selection, persistent anonymous carts, explicitly simulated payments, order tracking, and authenticated warehouse/order administration. **No real payments or shipping.**

## Run locally

Requires Node 22.9+ (tested with Node 26.2), npm, Go 1.26+ (tested Go 1.27.1), PostgreSQL 16+ executables (including `initdb`, `pg_ctl`, `psql`). Do not run the database script as root.

```bash
SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm ci
cp .env.example .env
./scripts/dev.sh
```

Open **http://127.0.0.1:3000** or **http://localhost:3000**. For local HTTP development, both loopback names are accepted on the configured port; deployed sites still require the exact `APP_ORIGIN`. CSRF tokens remain required. Browser cookies and carts are separate for each hostname. Admin: **http://127.0.0.1:3000/admin**. Local demonstration login: `admin` / `Behnosh-demo-2026!`. These are development credentials, not hidden secrets. Configure your own before exposing the service. Seed only creates a missing admin and does not reset an existing password.

In **Admin → حساب‌های کارکنان**, create staff accounts and grant access to inventory, orders, catalog, or customer support. Staff sign in at **http://127.0.0.1:3000/staff**. Customers open **پشتیبانی** from the storefront, and authorized staff reply from **پشتیبانی مشتریان**. Chat history belongs to the customer's existing browser session.

Staff with catalog access can create products in **محصولات و قیمت → افزودن محصول**, upload a photo, and set package prices. Use **نمایش در فروشگاه** to publish to the all-products catalog. Set the opening stock in **انبار و موجودی** before taking orders.

The script initializes a dedicated `.local/postgres` cluster on port **55432**, builds and starts Go on **8080**, and starts Next on **3000**. Ctrl-C stops the app processes; the local database intentionally persists. Stop it with `pg_ctl -D "$PWD/.local/postgres" stop`. Original assets in `output/` and all original Blender/build files are preserved.

If PostgreSQL is already managed elsewhere, set `DATABASE_URL` in `.env` and run the API/frontend separately instead of `scripts/dev.sh`:

```bash
set -a; source .env; set +a
(cd api && go run -buildvcs=false ./cmd/server)
# In a second terminal:
npm run dev
```

For a production-mode local preview: `npm run build`, then `npm run start -w apps/web`; run Go separately. The `.env.example` documents database URL, bind address, app origin, API origin, and seed admin credentials. HTTPS `APP_ORIGIN` enables Secure session cookies. The Next development/standalone rewrite routes API calls to Go; deployment should route `/api/*` directly at a single-origin reverse proxy. No mandatory external fonts/CDN or real gateway service.

## What works

- Full-viewport Behnosh film with overlay navigation, edge-to-edge inline playback without visible player controls. A Persian text transition leads into cans entering from opposite sides; ambient bubbles begin only in the following product section.
- Redesigned product journey: two-to-five-can scroll orbit, connected Persian script reveals, a traveling can with blended color chapters, circular Dadli flavor wipes, and a three-up product catalog.
- Ten repeatably generated showcase models; refined front-and-back can wraps, original-photo Dadli sleeves, and independent single/six-pack SKUs for all eleven products.
- Session-owned carts, live authoritative prices, atomic reservations, idempotent checkout.
- Deterministic success/failure/cancellation; retry after failure; 15-minute reservation expiry.
- Session-scoped order history; admin paid → processing → shipped transitions.
- Multiple inventory warehouses, signed stock adjustments with reasons, movement and audit history, warehouse creation, catalog price/name edits and variant activation.
- Reduced-motion posters, model failure fallback, RTL keyboard flavor tabs, focus-trapped cart dialog, mobile compositions, locally hosted Vazirmatn. Header scrolls away with the opening section.

## Source map

| Location | Responsibility |
|---|---|
| `apps/web/app`, `components`, `lib`, `styles` | Next presentation, GSAP motion, typed API consumer, storefront/admin UI |
| `api/internal/app` | Request validation, authorization, capability-specific business transactions |
| `api/internal/store` | Bounded PostgreSQL pool, migration runner, repeatable seed |
| `api/internal/payment` | Deterministic replaceable simulator boundary |
| `api/migrations` | Versioned relational schema |
| `api/openapi.json` | OpenAPI contract (integer-rial money) |
| `tests`, `scripts` | Browser flows, local setup, asset build and lab measurement |
| `docs` | Architecture, ER diagram, measurements and limitations |

Read [architecture](docs/architecture.md), [data model / ER diagram](docs/data-model.md), [API notes](docs/api.md), [performance and assets](docs/performance.md), and [verification / next steps](docs/verification.md).

The [all-products catalog](http://127.0.0.1:3000/products) presents the original website's 107 products across 13 brands and nine categories, with Persian-aware search, category/brand/packaging/availability filters, sorting, incremental loading, original product photography, and the persistent left-hand cart drawer. The homepage links to the catalog while its featured carousel retains its eleven 3D products. All prices, inventory and checkout remain explicitly simulated.

The [official catalog import](docs/catalog-import.md) preserves source data separately from offers. To enable demo purchasing for the 96 imported products on a fresh installation, first start the API to apply migrations/seed the showcase, then run:

```bash
set -a; source .env; set +a
cd api
go run -buildvcs=false ./cmd/import-catalog
go run -buildvcs=false ./cmd/enable-catalog-demo
```

Demo activation is explicit and repeatable; it leaves existing offers and stock untouched and never refills depleted stock. Catalog photos are shipped as optimized WebP files; regenerate them from the saved originals with `npm run assets:catalog` from the repository root. Catalog metadata is rendered from the verified snapshot; prices, availability and cart totals come from the live API.

## Verification

```bash
npm run typecheck
npm run build
cd api
TEST_DATABASE_URL='postgres://behnosh:behnosh-local@127.0.0.1:55432/behnosh?sslmode=disable' go test -race ./...
cd ..
# With both servers running; Chromium at /usr/bin/chromium or set CHROMIUM_PATH:
npm run test:e2e
npm run test:catalog
node scripts/performance.mjs
```

Go integration tests create/drop isolated random schemas and do not reset application data. Browser tests create clearly simulated orders, consume a tropical six-pack and restore that pack with an audited adjustment. The test fixture assumes the seeded 120-pack stock; use a fresh demonstration database if you have changed inventory. Screenshots and a machine-readable flow report go to ignored `test-results/`. Performance measurements go to `docs/`.

After changing the API contract: edit `scripts/api-contract.py`, run `python scripts/api-contract.py && npm run api:types`. Generated types are committed source artifacts; Go still performs runtime input validation.

## Asset regeneration

Git tracks the editable Blender models, original GLBs, source textures, asset documentation, and optimized runtime assets. Generated standalone preview HTML, ZIP packages, studio renders, diagnostic screenshots, logs, and Blender backup files are ignored. They remain on disk when cleaning an existing checkout; a fresh clone can regenerate previews with `python package_preview.py`, `python package_can.py`, and `python package_can_hq.py`. The bundled `output/model-viewer.min.js` is retained as the offline packaging dependency and marked vendored for GitHub statistics. Render studio images from the saved Blender scenes before creating ZIP bundles. Nothing is removed from existing Git history by this cleanup.

Shipped optimized GLBs and posters require no Blender at runtime. To regenerate, with Blender 4.3+ and source files present:

```bash
mkdir -p .local
blender -b -t 4 --python scripts/render-posters.py
npm run assets
```

Derivatives are written separately under `apps/web/public/assets`. The five v4 can wraps and legacy tropical HQ print are AI-reconstructed and are **not original production artwork**; small lettering, nutrition panels, barcodes and imagery are unverified visual reconstructions. The v4 wraps use the supplied lemon front/back photos and existing flavor photos; their source atlases and prompts are saved under `output/showcase/labels-v4`. Back surfaces and dimensions are inferred. A supplied high-resolution label is required for brand-accurate close-ups. WebP textures and simplification are used; Draco/Meshopt bitstream compression and KTX2 are deferred until device/decode benchmarks justify them. Version filenames must change whenever deployed asset bytes change.

This is a maintainable showcase MVP, not production certification. No field Core Web Vitals or real-phone frame-rate guarantee is claimed.

## Redesigned showcase assets

Run `npm run assets:showcase` to rebuild the featured product models and compressed web assets in one batch. Source photographs are preserved under `output/showcase/source`; unchanged model recipes are cached. Intermediate showcase GLBs, product renders, hash caches, and size reports are ignored; source images and shipped web assets stay tracked. See [showcase asset notes](output/showcase/README.md) for projection, styling, provenance and versioning. All eleven products (seven Delster and four Dadli) have single and six-pack demo variants, stock, cart and simulated checkout. The catalog supports RTL arrows, touch swipes, direct flavor selection, quantities and live totals. Full ingredient lists have not been supplied; the product disclosure explicitly identifies that missing information. The five-can hero uses five distinct can designs with visible stamped aluminum pull tabs. Dadli retains all four 3D bottles in one persistent canvas and pauses rendering outside the viewport; layered radial wipes tolerate rapid selection without resetting on scroll.
