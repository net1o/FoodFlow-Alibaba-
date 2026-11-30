# Changelog

All notable changes to the **Ali Baba Samosa Chat** ordering, KDS, Worker PWA, and management platform are documented in this file.

## [1.2.0] - 2026-11-28

### Added
- **Islamabad Flagship Relocation (`ISB-MAIN`)**: Configured **Ali Baba Samosa Chat** (single main store, Est. 2007) at Sultana Foundation Road, Farash Town, Islamabad (`33.6345, 73.1730`), with Islamabad quick-pick delivery zones (Farash Town, Tramri Chowk, Chak Shahzad, Khanna Pul, Bani Gala), authentic phone lines (`0323-5967989`, `0302-5995845`, `0305-5534028`), and automatic legacy-to-Islamabad Firestore migration.
- **Authentic Menu & Unified 2026 Branding**: Updated menu items from actual Farash Town menu boards (Aloo/Chicken/Qeema Samosas with complimentary Lahori chana, Special Samosa Chaat, Dahi Bhalla, Gol Gappay, Creamy Dry-Fruit Chaat, Sindhi Chicken Biryani, Hot Desi Ghee Jalebi, Khoya Badam Shakes, and Shadi/Event Boxes), unified octagonal brand crest (`/public/icon.svg` + brand emblem), new culinary photography, and authentic store/founder showcase band.
- **Non-Coder Owner Presentation (`Presentation` tab & `?view=presentation`)**: Interactive 10-slide presentation + printable handout (`src/portals/OwnerPresentationPortal.tsx` and `docs/NON_CODER_PRESENTATION_GUIDE.md`) explaining storefront ordering, EasyPaisa/JazzCash TIDs, Counter Ops, Kitchen KDS, Rider PWA, Super Admin HQ, and multi-branch Islamabad expansion in plain, non-technical language.

## [1.1.0] - 2026-11-28

### Added
- **Pakistan & Lahore Single-Store Localization**: Configured **Alibaba Samosa Center** (`ASC-MAIN`) at Liberty Market, Gulberg III, Lahore (`31.5112, 74.3514`, 12 km coverage radius, free delivery over `Rs. 2,000`).
- **Pakistani Menu & PKR Formatting**: Replaced menu items, ingredients, Lahore suppliers, workforce roster, and coupons (`SAMOSA15`, `ALIBABA100`) with PKR pricing formatted via `formatPKR()`.
- **EasyPaisa & JazzCash Support**:
  - Customer checkout selector supports **Cash on Delivery (COD)**, **EasyPaisa**, and **JazzCash** with store wallet numbers, account titles, 11/12-digit Transaction ID (TID), and sender mobile validation.
  - Branch Ops verification actions (`Verify Paid` / `Invalid TID`) for incoming wallet payments.
  - Super Admin Module 21 (`System Settings`) editable EasyPaisa/JazzCash account settings and one-click catalog sync (`Reset & Sync Alibaba Catalog`).
  - Automated merchant API endpoints (`/api/payments/wallet-intent` and `/api/payments/webhook/:provider`) ready for live EasyPaisa / JazzCash merchant credentials.
- **Vercel Serverless Deployment**: Added `src/server/apiApp.ts`, `api/index.ts`, and `vercel.json`.
- **Brand Assets & PWA Icons**: Custom samosa app icon (`public/icon.svg`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/apple-touch-icon.png`) and OpenGraph social preview (`public/social-preview.png`).
- **Documentation & GitHub Standards**: Added `AGENTS.md`, `docs/MODIFICATION_LOG.md`, beginner setup/payment/PWA/Supabase/troubleshooting guides, `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, issue/PR templates, and GitHub Actions CI.

### Fixed
- **Firestore Batch Order Creation Rules**: Replaced `exists(...)` with `existsAfter(...)` on `orders`, `statusHistory`, `assignments`, and `payments` rules in `firestore.rules` so batched writes no longer throw `PERMISSION_DENIED`.
- **Invalid Seed Order Transition**: Changed seeded order status from `'PREPARING'` to `'NEW'` in `firestoreService.ts` so initial workspace seeding passes strict state validation.
- **Google Maps Duplicate Provider**: Moved `<APIProvider>` to a single top-level wrapper in `src/App.tsx` and added `includedRegionCodes: ['pk']` + Lahore preset zones in `FoodFlowMap.tsx`.
- **Order Quote HTTP 400 Console Noise**: Updated `/api/orders/quote` to return HTTP `200` with `{ valid: false, error }` for out-of-range or coupon minimum messages.
- **Serverless WebSocket Error Loop & Snapshot Crashes**: Added non-throwing `reportSnapshotError` and capped WebSocket reconnect attempts at 2 in `FoodFlowContext.tsx`, plus updated KDS status label to `Firestore Realtime Sync Active`.
- **Mobile Responsiveness**: Added sticky compact module selector for Super Admin (`< lg`) and responsive mobile cart/checkout/header spacing.

## [1.0.0] - 2026-11-27

### Initial Release
- Unified platform architecture: Customer Storefront, Super Admin HQ (21 modules), Branch Operations Console, Live Kitchen Display System (KDS), and Worker PWA.
- Firebase Authentication + Firestore persistence + Google Maps live dispatch routing.
