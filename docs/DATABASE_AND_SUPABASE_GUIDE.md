# Database Guide: Current Firestore Setup vs. Migrating to Supabase

## 1. Can We Use the Database We Are Using Right Now?

**Yes — 100%!** Your application is already connected to a live, production-hosted **Firebase Firestore** database (`projectId: ai-studio-applet-webapp-69608`), with:
- Real-time order updates across Customer Storefront, Branch Ops, Kitchen KDS, and Rider PWA (`onSnapshot` listeners).
- Google Sign-In authentication (`Firebase Auth`).
- Strict deployed role-based security rules (`firestore.rules`) that protect customer phones/addresses, order integrity, and private worker salaries.
- Free Spark tier (50,000 reads/day, 20,000 writes/day, 1 GB storage — more than enough for a single busy Islamabad store).

You **do not need** to switch databases to launch, take real EasyPaisa/JazzCash/COD orders, or deploy on Vercel.

---

## 2. What If We Want to Move to Supabase (PostgreSQL) Later?

You **can** move to Supabase later because all business logic (PKR pricing, GST, delivery radius math, state machine, smart dispatch, daily closing, weekly settlements) is cleanly separated inside `src/modules/core/businessLogic.ts`, independent of Firebase!

### What Changes Would Be Required for Supabase?
If you decide to migrate to Supabase in the future, you would update these 3 layers:

| Layer | Current (Firebase) | Target (Supabase PostgreSQL) |
| --- | --- | --- |
| **Auth** | `src/lib/firebase.ts` + `src/context/AuthContext.tsx` | `@supabase/supabase-js` (`supabase.auth.signInWithOAuth`) |
| **Data & Realtime** | `src/modules/core/firestoreService.ts` + `onSnapshot` in `FoodFlowContext.tsx` | PostgreSQL tables (SQL/Drizzle/Prisma) + `supabase.channel(...).on('postgres_changes', ...)` |
| **Security Rules** | `firestore.rules` | PostgreSQL **Row-Level Security (RLS)** policies |

### High-Level Migration Steps
1. Create a Supabase project and obtain `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
2. Create SQL tables mirroring the entities in `firebase-blueprint.json` (`organizations`, `branches`, `menu_categories`, `products`, `coupons`, `orders`, `order_status_history`, `payments`, `workers`, `worker_earnings`, `worker_settlements`, `cash_reconciliations`, etc.).
3. Enable Row-Level Security (RLS) on every table matching the permissions in `firestore.rules`.
4. Swap `src/modules/core/firestoreService.ts` functions to read/write via Supabase client / server API routes while keeping `src/modules/core/businessLogic.ts` unchanged.

**Recommendation**: Launch on the existing **Firebase Firestore** setup now so you can accept orders immediately with zero migration delay, and revisit Supabase only if your store later needs complex multi-table SQL analytics or an external BI warehouse.
