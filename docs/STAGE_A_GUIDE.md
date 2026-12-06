# Mock Setu 2.0 — Stage A Deployment & Verification Guide (`public/`)

This project is deployed to Vercel Hobby directly from `public/` via `vercel.json` (`framework: null`, `outputDirectory: "public"`).

## Local Preview
```bash
python3 -m http.server 8080 --directory public
```
Open `http://localhost:8080`.

## Automated Validation & Tests (Stage A)
```bash
node scripts/validate_static.mjs
node --test tests/core.test.mjs tests/edge_cases.test.mjs
```

## Stage A Architecture (`public/`)
- **Entrypoint**: `public/index.html`, `public/styles.css`, `public/js/app.js`
- **Brand Assets**: `public/assets/logo.webp`, `public/assets/logo.svg`, `public/assets/logo-mark.webp`, `public/assets/logo-mark.svg`, `public/assets/favicon.png`
- **Bundled Local-Demo Data**: `public/data/catalog_config.json`, `public/data/starter_manifest.json` (165 original practice questions marked `pending_review` + 4 fixed practice blueprints)
- **Data & Migration**: `public/js/data/repository.js` (IndexedDB + `localStorage` fallback), `public/js/data/migration.js` (non-destructive backup & migration from `mock_setu_question_bank_v1`), `public/js/data/validation.js`, `public/js/data/catalog.js`, `public/js/data/seedLoader.js`
- **CBT Engine & Scoring**: `public/js/engine/testBuilder.js`, `public/js/engine/cbtSession.js`, `public/js/engine/scoring.js`, `public/js/utils/fraction.js`, `public/js/utils/prng.js`
- **Views**: `public/js/ui/shell.js`, `homeView.js`, `catalogViews.js`, `preTestView.js`, `cbtView.js`, `resultsView.js`, `dashboardView.js`, `staticPages.js`, `adminView.js`

## Stage B Status
Stage B cloud deployment (live Supabase Auth, RLS enforcement, and server-side scoring) is not deployed or verified by the Stage A static build inside `public/`.
