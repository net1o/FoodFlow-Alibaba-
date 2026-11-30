# Installation & Deployment Guide (Local + Vercel)

This beginner-friendly guide walks you through running **Ali Baba Samosa Chat** on your computer and publishing it online with **Vercel**.

---

## Part 1: Run on Your Own Computer (Local Setup)

### Step 1: Install Prerequisites
- Install **Node.js 20 or 22 LTS** from [nodejs.org](https://nodejs.org/).
- Install **Git** from [git-scm.com](https://git-scm.com/).

### Step 2: Download & Install Packages
```bash
git clone https://github.com/<your-username>/alibaba-samosa-center.git
cd alibaba-samosa-center
npm install
```

### Step 3: Set Up Environment Variables
Copy `.env.example` into a new `.env` file:
```bash
cp .env.example .env
```
Open `.env` and fill in your values if needed:
- `APP_URL`: `http://localhost:3000` for local testing, or your live `https://your-site.vercel.app` URL when deployed.
- `VITE_GOOGLE_MAPS_API_KEY`: Optional (maps and address autocomplete also gracefully fall back to Islamabad neighborhood presets if empty).
- EasyPaisa / JazzCash Merchant keys: Leave blank at first if using **Manual TID Verification** (recommended for starting out — see [Pakistan Payments Guide](./PAYMENTS_PAKISTAN.md)).

### Step 4: Start the App
```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

---

## Part 2: Sign In as Store Owner (Admin HQ)

1. Click **Sign In** in the top-right corner and sign in with your Google account (`dazzlingmushk@gmail.com`).
2. Once signed in, you will see an **Ops** button (or **Workspaces** menu) in the top header.
3. Click **Ops → Super Admin HQ** to manage menu prices, view financial reports, or open **21. System Settings** to set your EasyPaisa and JazzCash numbers.
4. If your database still contains any old USD or Lahore demo data, go to **Super Admin HQ → 21. System Settings** and click **Reset & Sync Islamabad Catalog**.

---

## Part 3: Deploy Live to Vercel (Free Tier Compatible)

Your codebase is already configured for Vercel (`vercel.json` + `api/index.ts`).

### Option A: One-Click GitHub → Vercel (Recommended for Beginners)
1. Push this repository to your GitHub account.
2. Go to [vercel.com/new](https://vercel.com/new) and sign in with GitHub.
3. Click **Import** next to your repository.
4. Vercel automatically reads `vercel.json` (Framework: **Vite**, Build Command: `npm run build`, Output: `dist`).
5. Under **Environment Variables**, add:
   - `APP_URL` = `https://your-project-name.vercel.app`
   - `VITE_GOOGLE_MAPS_API_KEY` = your Google Maps browser key (if using Google Maps in production)
6. Click **Deploy**!

### Option B: Deploy via Terminal (Vercel CLI)
```bash
npm install -g vercel
vercel login
vercel --prod
```

### Step 5 (CRITICAL after Vercel Deploy): Authorize Your Vercel Domain in Firebase!
Google Sign-In will block popups from a new domain until you whitelist it:
1. Open [Firebase Console](https://console.firebase.google.com/) → select project `ai-studio-applet-webapp-69608`.
2. Go to **Authentication → Settings → Authorized domains**.
3. Click **Add domain** and paste your Vercel domain (e.g., `alibaba-samosa-center.vercel.app`).
4. Save. Now Google Sign-In works for customers, riders, kitchen staff, and you!
