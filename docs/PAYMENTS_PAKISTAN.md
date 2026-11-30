# EasyPaisa & JazzCash Configuration Guide (Pakistan)

This guide explains how **Ali Baba Samosa Chat** accepts **Cash on Delivery (COD)**, **EasyPaisa**, and **JazzCash** in Pakistan — starting on **Day 1 with zero paperwork**, and upgrading later to **Automated Merchant API**.

---

## Mode 1: Day-1 Setup (Recommended — Takes 2 Minutes, Zero API Keys Required)

You can accept EasyPaisa and JazzCash immediately using your normal store wallet/Till number:

### Step 1: Enter Your Store Numbers in Admin Settings
1. Sign in with your Admin Google account (`dazzlingmushk@gmail.com`).
2. Click **Ops → Super Admin HQ** in the top navigation bar.
3. Scroll to **21. System Settings**.
4. Enter your real store numbers and titles:
   - **EasyPaisa Account / Till Number** (e.g., `0323-5967989`) & **Account Title** (`Ali Baba Samosa Chat`)
   - **JazzCash Account / Till Number** (e.g., `0302-5995845`) & **Account Title** (`Ali Baba Samosa Chat`)
5. Click **Save Store & Wallet Settings**.

### Step 2: How Customers Pay
1. On the checkout drawer, the customer picks **EasyPaisa** or **JazzCash** (or **Cash on Delivery**).
2. The screen automatically displays your store's EasyPaisa or JazzCash number, account title, and exact total in **Rs. (PKR)**.
3. The customer sends the money from their EasyPaisa/JazzCash app and types in:
   - The **Transaction ID (TID)** from their SMS/receipt (e.g., `12345678901`)
   - Their **Sender Mobile Number** (`03xx-xxxxxxx`)
4. Our backend (`/api/payments/verify`) checks the TID format, prevents duplicate reuse, and creates the order with payment status **`PENDING VERIFICATION`**.

### Step 3: How Counter Staff Verify & Accept
1. Open **Ops → Branch Ops → Incoming & Queue**.
2. Orders paid by wallet show a clear yellow badge with the **TID** and **Sender Number**.
3. Check the EasyPaisa/JazzCash SMS on your counter phone.
4. Click **Verify EASYPAISA Paid** (or **Verify JAZZCASH Paid**) and then **Accept** to send it to the Kitchen Display System! If the TID is fake or didn't arrive, click **Invalid TID** or **Reject**.

---

## Mode 2: Automated Merchant Gateway API (Optional Future Upgrade)

When your business registers for an **EasyPaisa Merchant Account** or **JazzCash Sandbox/Production Merchant Portal**, the platform already has backend endpoints built in `src/server/apiApp.ts`:
- `POST /api/payments/wallet-intent` — Generates signed HMAC-SHA256 payment requests
- `POST /api/payments/webhook/:provider` — Verifies incoming payment callbacks using constant-time `crypto.timingSafeEqual`

### To Enable Automated Checkout Later:
Add the merchant credentials from your bank/wallet portal into `.env` (locally) or **Vercel Project Settings → Environment Variables**:

#### For JazzCash Merchant Portal
```env
JAZZCASH_MERCHANT_ID="MC12345"
JAZZCASH_PASSWORD="your_merchant_password"
JAZZCASH_INTEGRITY_SALT="your_integrity_salt"
JAZZCASH_ENDPOINT="https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/"
```

#### For EasyPaisa Merchant Portal (Easypay)
```env
EASYPAISA_STORE_ID="12345"
EASYPAISA_HASH_KEY="your_hmac_hash_key"
EASYPAISA_ENDPOINT="https://easypay.easypaisa.com.pk/easypay/Index.jsf"
```

> **Important Security Note**: Never put `JAZZCASH_PASSWORD`, `JAZZCASH_INTEGRITY_SALT`, or `EASYPAISA_HASH_KEY` with a `VITE_` prefix. Keep them strictly server-side in `.env` or Vercel Environment Variables.
