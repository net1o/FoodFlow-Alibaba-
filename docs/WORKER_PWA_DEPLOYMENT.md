# Worker PWA & Kitchen Display System (KDS) Deployment Guide

**Short Answer:** **No separate server, domain, or Google Play Store account is needed!**
Your riders, kitchen chefs, counter waiters, and Kitchen Display screen all run as a **Progressive Web App (PWA)** built directly into this website.

---

## 1. How Workers Install It on Android / iPhone (Takes 15 Seconds)

### On Android (Chrome)
1. Open your website URL (e.g., `https://alibaba-samosa-center.vercel.app`) on the rider's or chef's phone in **Google Chrome**.
2. Tap **Sign In** and log in with that worker's Google account.
3. Tap the **"Install App"** button in the top bar (or Chrome menu **⋮ → Install app / Add to Home screen**).
4. An **Ali Baba Samosa Chat** icon appears on their phone home screen and opens full-screen like a native Android app!

### On iPhone / iPad (Safari)
1. Open the website URL in **Safari**.
2. Tap the **Share** icon (square with upward arrow) at the bottom.
3. Tap **Add to Home Screen** → **Add**.

### On Kitchen Tablet / Counter PC (KDS Screen)
1. Open Chrome or Edge on your kitchen tablet/monitor.
2. Sign in with the kitchen account and switch to **Kitchen KDS**.
3. Click the **Install icon** in Chrome's address bar to launch Kitchen KDS in a clean, borderless full-screen window.

---

## 2. How to Assign Staff & Riders Securely

Each staff member only sees the portal and records belonging to their role (protected by Firestore Security Rules):

1. Ask your rider, chef, or manager to visit the website and click **Sign In** with their Gmail once (this registers their user profile).
2. As Admin (`dazzlingmushk@gmail.com`), open **Ops → Super Admin HQ → 9. Roles & Permissions**.
3. Change their role dropdown to:
   - `rider` — Sees assigned Islamabad deliveries, Google Maps navigation button, Cash on Delivery (COD) collection, and personal weekly salary/incentive earnings.
   - `kitchen_staff` — Sees Kitchen KDS prep board, item checkboxes, prep timers, and delay alerts.
   - `waiter` — Sees pickup counter handovers.
   - `branch_manager` — Sees Branch Ops (accept/reject orders, verify EasyPaisa/JazzCash TIDs, dispatch riders, close daily cash drawer).
4. Also link their **Worker Roster** entry in **8. Worker Management** if creating new staff records.

---

## 3. Privacy & Security Guarantee for Workers
- Riders and kitchen staff **cannot** view other workers' salaries, advances, or settlement history.
- Riders **cannot** change menu prices, issue refunds, or view total business revenue.
- COD cash collected by a rider is tracked in a **separate ledger** (`codCollected` / `codDeposited`) so it never mixes with their earned wages/incentives.
