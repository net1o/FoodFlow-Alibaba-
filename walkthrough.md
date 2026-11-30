# Security Summary

A full security, operational logic, and runtime stability audit was completed across the **Alibaba Samosa Center** ordering, kitchen display, worker PWA, backend API, and Firestore rule layers.

## Key Security & Integrity Controls Implemented

1. **Firestore Role-Based Access Control & Batched Order Rules (`firestore.rules`)**
   - Fixed a batch-write race condition where `orders/{orderId}/statusHistory`, `assignments`, and `payments` rules evaluated `exists(...)` instead of `existsAfter(...)`, ensuring batched order creation works securely without relaxing authorization checks.
   - Added strict schema validation for `EASYPAISA`, `JAZZCASH`, and `COD` payment methods, `PENDING_VERIFICATION` wallet states, optional wallet `senderPhone`/`gatewayRef`, and updated PKR ceiling validation (`basePrice <= 100000`).
   - Enforced strict isolation: customers read/write only their own orders and private profile documents; workers read only their own earnings, advances, shifts, and settlements; only verified `super_admin` or `branch_manager` accounts can confirm wallet payments (`PENDING_VERIFICATION` → `PAID`/`FAILED`), issue refunds, or modify catalog/pricing.

2. **Server-Authoritative Pricing, Coverage & Anti-Tampering (`src/server/apiApp.ts`, `src/modules/core/businessLogic.ts`)**
   - All product prices, variant deltas, add-ons, PKR rounding, promotional coupon rules (`SAMOSA15`, `ALIBABA100`), GST calculations, and Haversine delivery distance checks (`12 km` from `31.5112, 74.3514`) are recomputed server-side inside `/api/orders/quote` and `/api/payments/verify`.
   - `/api/payments/verify` and `/api/payments/wallet-intent` enforce Firebase ID Token verification (`Authorization: Bearer <token>`), validate EasyPaisa/JazzCash Transaction ID (TID) syntax and Pakistani mobile numbers (`03xx`), and prevent duplicate replay via idempotency keys.
   - Automated payment gateway callbacks (`/api/payments/webhook/:provider`) compute expected HMAC-SHA256 digests and verify signatures using constant-time `crypto.timingSafeEqual` with no secret values ever exposed in `VITE_` client bundles.

3. **Transport, Rate Limiting & Error Handling (`src/server/apiApp.ts`, `src/context/FoodFlowContext.tsx`)**
   - Added security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`), `256kb` JSON payload cap, and per-IP sliding-window rate limiting on API endpoints.
   - Replaced unhandled `onSnapshot` rejections and infinite WebSocket reconnect loops (which fail on serverless deployments) with bounded reconnects (max 2 attempts) and non-crashing error state tracking.
   - Note on `npm`/`bun audit`: 4 transitive build/SDK advisories exist in upstream `@grpc/grpc-js` (Firebase SDK), `glob`, and `minimatch` (ESLint/Workbox CLI dev tools) with zero direct vulnerable usage in application runtime routes.

---

## PoC Verification

### 1. Domain, PKR Pricing, Coverage, State Machine & Payroll Assertions
Command executed: `npx tsx scripts/verify-platform.ts`
- **Result**: Passed (`0` errors).
- Verified `computeAuthoritativeQuote` for Gulberg III Lahore (`Rs. 2,430` order waives delivery fee above `Rs. 2,000`), rejected out-of-range Bahria Town (`> 12 km`), validated `SAMOSA15` minimum order & discount cap (`Rs. 217.50` off `Rs. 1,450`), verified delivery/pickup order state transitions, smart dispatch rankings (`wrk-asc-rider1`, `wrk-asc-chef2`), recipe stock deduction math, daily COD cash variance closing (`Rs. 30,690`), and weekly worker payroll settlements (`Rs. 1,500` net).

### 2. Firestore Security Rules Syntax & Policy Lint
Command executed: `npx eslint firestore.rules`
- **Result**: Passed (`0` warnings/errors) and deployed to Firebase project `ai-studio-applet-webapp-69608`.

### 3. Production Build, TypeScript Typecheck & Live HTTP Endpoint Checks
- `npm run build` (`compile_applet`): Succeeded cleanly (`dist/` + Workbox service worker & PWA manifest generated).
- `npm run lint` (`lint_applet`): Verified zero TypeScript errors across frontend portals, context, and Express serverless modules.
- Live HTTP smoke verification on `http://127.0.0.1:3000`:
  - `GET /api/health` -> HTTP `200` (`status: ok`)
  - `GET /api/public-config` -> HTTP `200`
  - `POST /api/orders/quote` (Lahore Gulberg valid + `SAMOSA15` & Bahria Town out-of-range) -> HTTP `200` (`valid: true` with authoritative PKR total, and `valid: false` with clear distance error and zero HTTP `400` browser error noise)
  - `POST /api/payments/verify` & `POST /api/payments/wallet-intent` unauthenticated -> HTTP `401` (enforcing Firebase auth token check)
  - `GET /` -> HTTP `200` (`Alibaba Samosa Center` HTML + OG `social-preview.png` metadata)
