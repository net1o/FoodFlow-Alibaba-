# Modification Log

> **Rule**: Every significant change to code, database schemas, security rules, payment flows, or deployment config MUST be appended here (newest entry at the top). See [`AGENTS.md`](../AGENTS.md).

---

## Entry #004 — 2026-11-28 — Islamabad Flagship Pivot, Unified 2026 Branding & Non-Coder Owner Presentation

- **Author / Agent**: Platform Engineering
- **Scope**: Relocation from Lahore placeholder to Farash Town, Islamabad (`ISB-MAIN`), authentic menu integration, unified brand emblem & photography, and non-coder 10-slide presentation.
- **Summary of Changes**:
  1. **Islamabad Flagship & Menu (`src/modules/catalog/seedData.ts`, `src/modules/core/firestoreService.ts`, `src/components/maps/FoodFlowMap.tsx`)**:
     - Configured single main branch **Ali Baba Samosa Chat — Main Branch** (`branch-alibaba-main` / `ISB-MAIN`) at **Sultana Foundation Road, Farash Town, Islamabad** (`33.6345, 73.1730`), 12 km coverage, free delivery over `Rs. 1,500`, hotlines `0323-5967989`, `0302-5995845`, `0305-5534028`.
     - Replaced menu with authentic shop dishes and PKR prices matching real signage, integrating both generated culinary photography (`src/assets/images/alibaba_*.jpg`) and authentic uploaded shop/food photos (`/assets/aistudio/*.jpg`).
     - Added automatic detection in `seedInitialWorkspaceIfEmpty()` for old `ASC-MAIN` / `lat < 33` documents so existing Firestore workspaces auto-migrate cleanly to Islamabad.
  2. **Upgraded Expansion-Ready Brand Identity (`public/icon.svg`, `public/social-preview.jpg`, `index.html`, `vite.config.ts`, `src/components/TopNav.tsx`, `src/portals/CustomerPortal.tsx`)**:
     - Standardized brand name to **Ali Baba Samosa Chat (Est. 2007 · Islamabad)** across navigation, HTML metadata, PWA manifest, and backend `/api/public-config`.
     - Added **"Farash Town Heritage · Since 2007"** showcase section on Customer Storefront highlighting real counter & founder photos alongside the new octagonal brand crest.
  3. **Non-Coder Presentation (`src/portals/OwnerPresentationPortal.tsx`, `src/App.tsx`, `docs/NON_CODER_PRESENTATION_GUIDE.md`)**:
     - Built a 10-slide interactive presentation (with keyboard arrows, slide-by-slide navigation, all-slides handout view, and Print/Save-PDF button) reachable from the **Presentation** top nav tab or `?view=presentation`.
- **Verification**:
  - `npm run lint`, `npm run build`, `npx tsx scripts/verify-platform.ts`, `npx eslint firestore.rules`.

---

## Entry #003 — 2026-11-28 — Pakistan Localization, EasyPaisa/JazzCash, Bug Fixes, Vercel & GitHub Readiness

- **Author / Agent**: Platform Engineering
- **Scope**: Full codebase audit, Pakistan single-store conversion, runtime error fixes, Vercel serverless packaging, PWA & GitHub assets, documentation.
- **Summary of Changes**:
  1. **Brand, Store & Currency (`src/modules/catalog/seedData.ts`, `src/modules/core/businessLogic.ts`, `src/types/foodflow.ts`)**:
     - Converted to single-store **Alibaba Samosa Center** (`branch-alibaba-main` / `ASC-MAIN`) in Liberty Market, Gulberg III, Lahore (`31.5112, 74.3514`, 12 km delivery radius, Rs. 120 base + Rs. 25/km, free over Rs. 2,000, 5% GST).
     - Added `formatPKR()` helper and localized all products, variants, add-ons, ingredients, suppliers, workers, and promo codes (`SAMOSA15`, `ALIBABA100`) to Pakistan.
     - Added automatic legacy SF-branch migration + manual `resetToAlibabaPakistanCatalog()` in `src/modules/core/firestoreService.ts`.
  2. **Pakistani Payments (`src/server/apiApp.ts`, `src/portals/CustomerPortal.tsx`, `src/portals/BranchDashboard.tsx`, `src/portals/SuperAdminDashboard.tsx`)**:
     - Added **EasyPaisa** and **JazzCash** alongside **Cash on Delivery (COD)** with manual TID + sender phone capture (`PENDING_VERIFICATION` -> manager `verifyWalletPayment` -> `PAID`).
     - Added HMAC-SHA256 merchant endpoints (`/api/payments/wallet-intent`, `/api/payments/webhook/:provider` with `crypto.timingSafeEqual`) for future live EasyPaisa/JazzCash Merchant Portal activation.
     - Added wallet configuration inputs + one-click database sync button in Super Admin Module 21 (`System Settings`).
  3. **Runtime Error & Security Audit Fixes**:
     - Fixed `PERMISSION_DENIED` batch write failures in `firestore.rules` (`existsAfter(...)`), deployed updated rules, and fixed `'NEW'` status on seeded sample orders.
     - Consolidated `<APIProvider>` into `src/App.tsx` to eliminate duplicate Google Maps API loader warnings; localized autocomplete presets to Lahore (`pk`).
     - Updated `/api/orders/quote` to return structured HTTP `200` `{ valid: false }` for business validation messages instead of noisy HTTP `400` browser console errors.
     - Hardened `onSnapshot` error handling and bounded `/ws` retries in `FoodFlowContext.tsx`.
     - Eliminated stale `cat-burgers`/`branch-soma` defaults and added empty-branch fallbacks across `BranchDashboard.tsx` and `WorkerPWAPortal.tsx`.
  4. **Vercel, PWA & GitHub Community Setup**:
     - Created `api/index.ts`, `vercel.json`, `src/server/apiApp.ts`, updated `.env.example`, `index.html`, and `vite.config.ts`.
     - Generated samosa brand icons (`public/icon.svg`, `public/pwa-*.png`, `public/apple-touch-icon.png`) and OpenGraph social preview (`public/social-preview.png`).
     - Added `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.github/` templates + CI workflow, `AGENTS.md`, `CHANGELOG.md`, `walkthrough.md`, and complete guides in `docs/`.
- **Verification**:
  - `npm run lint` — Pending final run
  - `npm run build` — Pending final run
  - `npx tsx scripts/verify-platform.ts` — Updated to Lahore & PKR assertions
  - `npx eslint firestore.rules` — Passed (`0` errors) and deployed live

---

## Entry #002 — 2026-11-27 — Firebase Provisioning & Google Maps Integration

- **Summary of Changes**:
  - Provisioned Firebase project `ai-studio-applet-webapp-69608` and Firestore database `ai-studio-485c84e2-d3f2-4cd0-8cc1-d120d8d7a75b`.
  - Configured Google Maps Platform Places, Geocoding, and Directions views in `src/components/maps/FoodFlowMap.tsx`.
  - Enabled admin bootstrap for `dazzlingmushk@gmail.com`.

---

## Entry #001 — 2026-11-27 — Initial Modular Monolith Architecture

- **Summary of Changes**:
  - Built 5 unified portals (Customer Storefront, Super Admin HQ 21 modules, Branch Ops, Kitchen KDS, Worker PWA), Express API + WebSocket server, and Firestore schema blueprint.
