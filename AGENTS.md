# AGENTS.md — Engineering Guide for Coding Agents & Contributors

This file defines repository conventions, architectural boundaries, verification commands, and mandatory logging rules for any AI coding agent or human engineer modifying **Ali Baba Samosa Chat**.

## 1. Platform Overview

- **Store Name**: Ali Baba Samosa Chat (Main Branch: Sultana Foundation Road, Farash Town, Islamabad, Pakistan · Est. 2007)
- **Currency**: Pakistani Rupee (`PKR`, formatted via `formatPKR()` in `src/modules/core/businessLogic.ts`)
- **Stack**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Express (`server.ts` / `api/index.ts`) + Firebase Auth & Firestore + Google Maps Platform + Workbox PWA (`vite-plugin-pwa`)
- **Deployment Targets**:
  - **Local / VM**: `npm run dev` or `npm start` (`tsx server.ts`, includes WebSocket hub at `/ws`)
  - **Vercel Serverless**: `vercel.json` + `api/index.ts` -> exports Express app from `src/server/apiApp.ts` (real-time order & KDS sync runs over Firestore `onSnapshot` listeners without needing WebSockets)

## 2. Directory & Module Map

| Path | Responsibility |
| --- | --- |
| `src/types/foodflow.ts` | Canonical domain types, state machine (`canTransitionOrder`), payment methods (`COD`, `EASYPAISA`, `JAZZCASH`) |
| `src/modules/catalog/seedData.ts` | Single-branch Islamabad catalog (`ISB-MAIN`), PKR prices, coupons (`SAMOSA15`, `ALIBABA100`), staff & recipes |
| `src/modules/core/businessLogic.ts` | `formatPKR`, Haversine coverage, server-authoritative pricing (`computeAuthoritativeQuote`), smart assignment, closing/settlement math |
| `src/modules/core/firestoreService.ts` | Batched Firestore operations, order placement, EasyPaisa/JazzCash verification, legacy-to-Islamabad migration, catalog reset |
| `src/context/AuthContext.tsx` | Google Sign-In, role loading (`super_admin`, `branch_manager`, `kitchen_staff`, `rider`, `waiter`, `customer`) |
| `src/context/FoodFlowContext.tsx` | Real-time Firestore listeners, cart state, bounded WebSocket hub client |
| `src/server/apiApp.ts` | Shared Express routes (`/api/health`, `/api/orders/quote`, `/api/payments/wallet-intent`, `/api/payments/verify`, `/api/payments/webhook/:provider`, dispatch/finance helpers) |
| `api/index.ts` & `vercel.json` | Vercel serverless adapter & SPA/API routing |
| `src/portals/` | `CustomerPortal.tsx`, `OwnerPresentationPortal.tsx`, `BranchDashboard.tsx`, `KDSPortal.tsx`, `WorkerPWAPortal.tsx`, `SuperAdminDashboard.tsx` |
| `firestore.rules` & `firebase-blueprint.json` | Schema blueprint and strict RBAC Firestore security rules |

## 3. Non-Negotiable Engineering Rules

1. **Server-Authoritative Money & Quotes**: Never trust client-submitted order subtotals, delivery fees, taxes, or coupon discounts. Every order goes through `computeAuthoritativeQuote()` and `/api/payments/verify`.
2. **Firestore Rule Parity**: If you add fields to documents written in `firestoreService.ts` or change `writeBatch` creation order, update `firestore.rules` + `firebase-blueprint.json`, lint with `npx eslint firestore.rules`, and deploy rules before testing.
3. **No Exposed Secrets**: Never prefix merchant keys, integrity salts, or private keys with `VITE_`. Only public browser identifiers (Firebase web config, `VITE_GOOGLE_MAPS_API_KEY`) belong in frontend bundles.
4. **PKR Currency Formatting**: Always use `formatPKR(amount)` — never hardcode `$` or `.toFixed(2)` USD strings in UI components.
5. **Single-Store Simplicity & Responsive Design**: Keep single-branch UI uncluttered (branch dropdowns appear only when `branches.length > 1`) and verify both `375px` mobile and `1280px+` desktop layouts.
6. **Mandatory Change Logging**: After every meaningful code, schema, or rule modification, append an entry to [`docs/MODIFICATION_LOG.md`](./docs/MODIFICATION_LOG.md) and summarize user-facing updates in [`CHANGELOG.md`](./CHANGELOG.md).

## 4. Verification Commands

Run these checks before committing or deploying:

```bash
npm run lint                       # TypeScript check (tsc --noEmit)
npm run build                      # Vite + PWA build
npx tsx scripts/verify-platform.ts # Domain, PKR pricing, coverage, dispatch & payroll assertions
npx eslint firestore.rules         # Validate Firestore security rules syntax & patterns
```
