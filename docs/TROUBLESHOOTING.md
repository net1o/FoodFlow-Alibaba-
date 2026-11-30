# Troubleshooting Guide

Common issues and how to fix them quickly.

---

## 1. "I still see old San Francisco branches or $ USD prices"
**Cause**: Your Firestore database still holds sample data seeded before the Pakistan update.
**Fix**:
1. Sign in as Admin (`dazzlingmushk@gmail.com`).
2. Open **Ops → Super Admin HQ → 21. System Settings**.
3. Click **Reset & Sync Islamabad Catalog**. Refresh the page.

---

## 2. "Google Sign-In popup fails or shows unauthorized-domain after Vercel deploy"
**Cause**: Firebase Authentication only allows Google login popups from domains on its allowlist.
**Fix**:
1. Go to [Firebase Console](https://console.firebase.google.com/) → `ai-studio-applet-webapp-69608` → **Authentication → Settings → Authorized domains**.
2. Add your exact Vercel domain (e.g. `alibaba-samosa-center.vercel.app`) and custom domain if you connected one.

---

## 3. "Kitchen KDS shows 'Firestore Realtime Sync Active' instead of 'Live WebSocket'"
**Cause**: Serverless hosts (like Vercel) do not keep persistent `/ws` WebSocket servers open.
**Fix**: This is **expected and harmless**! All orders, KDS item checkboxes, and rider assignments still update in real time across devices via **Firebase Firestore `onSnapshot`**.

---

## 4. "Address autocomplete doesn't show street suggestions"
**Cause**: `VITE_GOOGLE_MAPS_API_KEY` is missing or restricted in `.env` / Vercel.
**Fix**:
- Built-in **Islamabad quick-pick areas** (Farash Town, Tramri Chowk, Chak Shahzad, Khanna Pul, Bani Gala) still work automatically even without a Google Maps key.
- To enable full Google Places street autocomplete, add a valid `VITE_GOOGLE_MAPS_API_KEY` with **Places API**, **Maps JavaScript API**, and **Geocoding API** enabled in Google Cloud Console.

---

## 5. "Order quote says address is outside delivery coverage"
**Cause**: Delivery address is more than `12 km` straight-line distance from **Ali Baba Samosa Chat** (Sultana Foundation Road, Farash Town, Islamabad `33.6345, 73.1730`).
**Fix**:
- Customer can switch to **Self Pickup** (zero delivery fee), OR
- Store owner can increase `deliveryRadiusKm` on `branch-alibaba-main` if they deliver farther (e.g. Bahria Town or F-10).

---

## 6. "Firestore Permission Denied when placing order or updating status"
**Fix**: Redeploy `firestore.rules` from the workspace:
```bash
npx eslint firestore.rules
```
Ensure you are using the latest `firestore.rules` (which uses `existsAfter(...)` for batched order + history + payment writes).
