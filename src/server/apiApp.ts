import crypto from 'node:crypto';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import {
  calculateDailyClosing,
  calculateWeeklySettlement,
  computeAuthoritativeQuote,
  roundMoney,
  scoreWorkerAssignments,
  validateStatusTransition,
} from '../modules/core/businessLogic.ts';
import {
  SEED_BRANCHES,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from '../modules/catalog/seedData.ts';
import type {
  Branch,
  Coupon,
  OrderStatus,
  OrderType,
  PaymentMethod,
  Product,
  Worker,
} from '../types/foodflow.ts';

if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminAuth = getAuth();

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export interface ApiAppOptions {
  onBroadcast?: (room: string, event: string, payload: unknown) => void;
}

const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing bearer token' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

// Sliding-window rate limiter for sensitive endpoints
const rateBucket: Record<string, number[]> = {};
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const history = (rateBucket[key] || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please slow down.' });
      return;
    }
    history.push(now);
    rateBucket[key] = history;
    next();
  };
}

// Authoritative server-side catalog registry (seeded and synced by Super Admin)
let authoritativeBranches: Branch[] = [...SEED_BRANCHES];
let authoritativeProducts: Product[] = [...SEED_PRODUCTS];
let authoritativeCoupons: Coupon[] = [...SEED_COUPONS];

// Idempotent payment callback deduplication ledger
const verifiedPayments = new globalThis.Map<
  string,
  {
    paymentId: string;
    gatewayRef: string;
    amount: number;
    orderId: string;
    method: PaymentMethod;
    status: string;
    createdAt: string;
  }
>();

function computeJazzCashHash(fields: Record<string, string>, integritySalt: string): string {
  const sortedKeys = Object.keys(fields)
    .filter((k) => fields[k] !== '' && k !== 'pp_SecureHash')
    .sort();
  const hashString = `${integritySalt}&${sortedKeys.map((k) => fields[k]).join('&')}`;
  return crypto.createHmac('sha256', integritySalt).update(hashString).digest('hex').toUpperCase();
}

export function createApiApp(options: ApiAppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'alibaba-samosa-center',
      currency: 'PKR',
      branchCount: authoritativeBranches.length,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/public-config', (_req, res) => {
    res.json({
      mapsApiKey: process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '',
      brandName: 'Ali Baba Samosa Chat',
      currency: 'PKR',
      currencySymbol: 'Rs.',
      paymentGateways: {
        easypaisaApiConfigured: Boolean(
          process.env.EASYPAISA_STORE_ID && process.env.EASYPAISA_HASH_KEY
        ),
        jazzcashApiConfigured: Boolean(
          process.env.JAZZCASH_MERCHANT_ID &&
            process.env.JAZZCASH_PASSWORD &&
            process.env.JAZZCASH_INTEGRITY_SALT
        ),
      },
    });
  });

  // Sync authoritative catalog when Super Admin edits branches, products, or coupons
  app.post('/api/catalog/sync', requireAuth, (req: AuthRequest, res) => {
    if (req.user?.email !== 'dazzlingmushk@gmail.com') {
      res.status(403).json({ error: 'Only Super Admin can update authoritative catalog.' });
      return;
    }
    const { branches, products, coupons } = req.body || {};
    if (Array.isArray(branches) && branches.length > 0) authoritativeBranches = branches;
    if (Array.isArray(products) && products.length > 0) authoritativeProducts = products;
    if (Array.isArray(coupons)) authoritativeCoupons = coupons;
    res.json({ ok: true });
  });

  // Authoritative server-side price, coupon, coverage, and tax calculation
  // Returns HTTP 200 { valid: false, error } for business validation issues to avoid noisy 400 console logs
  app.post('/api/orders/quote', rateLimit(80, 60_000), (req, res) => {
    const { branchId, orderType, items, deliveryLat, deliveryLng, couponCode } = req.body || {};
    if (typeof branchId !== 'string' || !Array.isArray(items)) {
      res.status(400).json({ valid: false, error: 'Malformed quote request payload.' });
      return;
    }

    const branch = authoritativeBranches.find((b) => b.id === branchId) || authoritativeBranches[0];
    if (!branch) {
      res.status(404).json({ valid: false, error: 'Selected store branch not found.' });
      return;
    }

    const quote = computeAuthoritativeQuote({
      branch,
      products: authoritativeProducts,
      coupons: authoritativeCoupons,
      orderType: (orderType as OrderType) || 'DELIVERY',
      items,
      deliveryLat: typeof deliveryLat === 'number' ? deliveryLat : undefined,
      deliveryLng: typeof deliveryLng === 'number' ? deliveryLng : undefined,
      couponCode: typeof couponCode === 'string' ? couponCode : undefined,
    });

    res.json(quote);
  });

  // Pakistani Digital Wallet Checkout Intent (EasyPaisa & JazzCash)
  app.post('/api/payments/wallet-intent', rateLimit(30, 60_000), requireAuth, (req: AuthRequest, res) => {
    const { provider, amount, orderRef } = req.body || {};
    if (provider !== 'EASYPAISA' && provider !== 'JAZZCASH') {
      res.status(400).json({ error: 'Provider must be EASYPAISA or JAZZCASH.' });
      return;
    }
    const numericAmount = roundMoney(Number(amount || 0));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      res.status(400).json({ error: 'Amount must be a positive PKR figure.' });
      return;
    }

    if (provider === 'JAZZCASH' && process.env.JAZZCASH_MERCHANT_ID && process.env.JAZZCASH_PASSWORD && process.env.JAZZCASH_INTEGRITY_SALT) {
      const now = new Date();
      const txnDateTime = now.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
      const txnRefNo = `T${txnDateTime}${Math.floor(100 + Math.random() * 900)}`;
      const fields: Record<string, string> = {
        pp_Version: '1.1',
        pp_TxnType: 'MWALLET',
        pp_Language: 'EN',
        pp_MerchantID: process.env.JAZZCASH_MERCHANT_ID,
        pp_Password: process.env.JAZZCASH_PASSWORD,
        pp_TxnRefNo: txnRefNo,
        pp_Amount: String(Math.round(numericAmount * 100)), // Paisas
        pp_TxnCurrency: 'PKR',
        pp_TxnDateTime: txnDateTime,
        pp_BillReference: typeof orderRef === 'string' ? orderRef : txnRefNo,
        pp_Description: 'Ali Baba Samosa Chat Order',
        pp_ReturnURL: `${process.env.APP_URL || ''}/api/payments/webhook/jazzcash`,
      };
      fields.pp_SecureHash = computeJazzCashHash(fields, process.env.JAZZCASH_INTEGRITY_SALT);
      res.json({
        mode: 'GATEWAY_API',
        provider,
        endpoint: process.env.JAZZCASH_CHECKOUT_URL || 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/',
        fields,
      });
      return;
    }

    if (provider === 'EASYPAISA' && process.env.EASYPAISA_STORE_ID && process.env.EASYPAISA_HASH_KEY) {
      const orderId = typeof orderRef === 'string' && orderRef ? orderRef : `ASC-${Date.now()}`;
      const raw = `amount=${numericAmount.toFixed(2)}&orderRefNum=${orderId}&storeId=${process.env.EASYPAISA_STORE_ID}`;
      const encryptedHashRequest = crypto
        .createHmac('sha256', process.env.EASYPAISA_HASH_KEY)
        .update(raw)
        .digest('base64');
      res.json({
        mode: 'GATEWAY_API',
        provider,
        endpoint: process.env.EASYPAISA_CHECKOUT_URL || 'https://easypaystg.easypaisa.com.pk/easypay/Index.jsf',
        fields: {
          storeId: process.env.EASYPAISA_STORE_ID,
          amount: numericAmount.toFixed(2),
          orderRefNum: orderId,
          merchantHashedReq: encryptedHashRequest,
          postBackURL: `${process.env.APP_URL || ''}/api/payments/webhook/easypaisa`,
        },
      });
      return;
    }

    res.json({
      mode: 'MANUAL_WALLET_TID',
      provider,
      amount: numericAmount,
      currency: 'PKR',
      instructions:
        'Transfer total PKR to the store EasyPaisa/JazzCash number shown at checkout and enter your 11-12 digit TID.',
    });
  });

  // Payment gateway & wallet TID verification (idempotent)
  app.post('/api/payments/verify', rateLimit(30, 60_000), requireAuth, (req: AuthRequest, res) => {
    const { idempotencyKey, orderId, amount, method, transactionRef, senderPhone } = req.body || {};
    if (
      typeof idempotencyKey !== 'string' ||
      idempotencyKey.length < 6 ||
      typeof orderId !== 'string' ||
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      res.status(400).json({ error: 'Invalid payment verification payload.' });
      return;
    }

    const existing = verifiedPayments.get(idempotencyKey);
    if (existing) {
      res.status(409).json({
        error: 'Duplicate payment submission safely blocked.',
        duplicate: true,
        existing,
      });
      return;
    }

    const normalizedMethod: PaymentMethod =
      method === 'EASYPAISA' || method === 'JAZZCASH' || method === 'DIGITAL' ? method : 'COD';

    if (normalizedMethod === 'EASYPAISA' || normalizedMethod === 'JAZZCASH') {
      const cleanRef = typeof transactionRef === 'string' ? transactionRef.trim() : '';
      const cleanPhone = typeof senderPhone === 'string' ? senderPhone.trim() : '';
      if (cleanRef.length < 6 || cleanRef.length > 48) {
        res.status(400).json({
          error: `Please enter a valid ${normalizedMethod === 'EASYPAISA' ? 'EasyPaisa' : 'JazzCash'} Transaction ID (TID) of at least 6 characters.`,
        });
        return;
      }
      if (cleanPhone.length < 10) {
        res.status(400).json({
          error: 'Please enter the 11-digit Pakistani mobile number used to send the wallet payment (e.g. 0300-1234567).',
        });
        return;
      }
    }

    const isInstantDigital = normalizedMethod === 'DIGITAL';
    const record = {
      paymentId: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      gatewayRef:
        typeof transactionRef === 'string' && transactionRef.trim()
          ? transactionRef.trim().slice(0, 64)
          : `ASC-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
      amount: roundMoney(amount),
      orderId,
      method: normalizedMethod,
      status: isInstantDigital ? 'VERIFIED' : 'PENDING_VERIFICATION',
      createdAt: new Date().toISOString(),
    };
    verifiedPayments.set(idempotencyKey, record);
    res.json({ verified: true, ...record });
  });

  // Gateway webhook verification endpoint for live EasyPaisa / JazzCash merchant callbacks
  app.post('/api/payments/webhook/:provider', (req, res) => {
    const provider = req.params.provider;
    const payload = (req.body || {}) as Record<string, string>;

    if (provider === 'jazzcash') {
      const salt = process.env.JAZZCASH_INTEGRITY_SALT;
      if (!salt) {
        res.status(503).json({ error: 'JazzCash merchant integrity salt is not configured.' });
        return;
      }
      const receivedHash = String(payload.pp_SecureHash || '').toUpperCase();
      const expectedHash = computeJazzCashHash(payload, salt);
      if (
        !receivedHash ||
        receivedHash.length !== expectedHash.length ||
        !crypto.timingSafeEqual(Buffer.from(receivedHash), Buffer.from(expectedHash))
      ) {
        res.status(401).json({ error: 'Invalid JazzCash webhook signature.' });
        return;
      }
      res.json({ ok: true, status: payload.pp_ResponseCode === '000' ? 'PAID' : 'FAILED' });
      return;
    }

    if (provider === 'easypaisa') {
      const hashKey = process.env.EASYPAISA_HASH_KEY;
      if (!hashKey) {
        res.status(503).json({ error: 'EasyPaisa merchant hash key is not configured.' });
        return;
      }
      const sig = String(req.headers['x-easypaisa-signature'] || '');
      const expected = crypto.createHmac('sha256', hashKey).update(JSON.stringify(payload)).digest('hex');
      if (
        !sig ||
        sig.length !== expected.length ||
        !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
      ) {
        res.status(401).json({ error: 'Invalid EasyPaisa webhook signature.' });
        return;
      }
      res.json({ ok: true });
      return;
    }

    res.status(404).json({ error: 'Unknown payment provider.' });
  });

  // Strict Order Status Transition Validation
  app.post('/api/orders/validate-transition', requireAuth, (req: AuthRequest, res) => {
    const { fromStatus, toStatus, orderType } = req.body || {};
    const result = validateStatusTransition(
      fromStatus as OrderStatus,
      toStatus as OrderStatus,
      orderType as OrderType
    );
    if (!result.allowed) {
      res.status(422).json(result);
      return;
    }
    res.json(result);
  });

  // Smart Worker Assignment Engine
  app.post('/api/dispatch/recommend', rateLimit(40, 60_000), requireAuth, (req: AuthRequest, res) => {
    const { workers, branchId, assignmentType, priority, deliveryLat, deliveryLng, excludedWorkerIds } =
      req.body || {};
    const branch = authoritativeBranches.find((b) => b.id === branchId) || authoritativeBranches[0];
    if (!branch) {
      res.status(404).json({ error: 'Branch not found.' });
      return;
    }
    const ranked = scoreWorkerAssignments({
      workers: Array.isArray(workers) ? (workers as Worker[]) : [],
      branch,
      assignmentType: assignmentType === 'RIDER' ? 'RIDER' : 'KITCHEN',
      priority: priority === 'HIGH' ? 'HIGH' : 'NORMAL',
      deliveryLat,
      deliveryLng,
      excludedWorkerIds,
    });
    res.json({ recommendations: ranked });
  });

  // Daily Branch Cash & COD Closing Verification
  app.post('/api/finance/daily-closing', requireAuth, (req: AuthRequest, res) => {
    const { expectedCash, countedCash, digitalTotal, refundTotal, expensesTotal } = req.body || {};
    const summary = calculateDailyClosing({
      expectedCash: Number(expectedCash || 0),
      countedCash: Number(countedCash || 0),
      digitalTotal: Number(digitalTotal || 0),
      refundTotal: Number(refundTotal || 0),
      expensesTotal: Number(expensesTotal || 0),
    });
    res.json(summary);
  });

  // Weekly Worker Settlement Calculator
  app.post('/api/finance/settlements/calculate', requireAuth, (req: AuthRequest, res) => {
    const { workerId, earnings, advances } = req.body || {};
    if (typeof workerId !== 'string') {
      res.status(400).json({ error: 'workerId is required.' });
      return;
    }
    const summary = calculateWeeklySettlement({
      workerId,
      earnings: Array.isArray(earnings) ? earnings : [],
      advances: Array.isArray(advances) ? advances : [],
    });
    res.json(summary);
  });

  app.post('/api/realtime/broadcast', requireAuth, (req: AuthRequest, res) => {
    const { room, event, payload } = req.body || {};
    if (typeof room !== 'string' || typeof event !== 'string') {
      res.status(400).json({ error: 'Invalid broadcast payload.' });
      return;
    }
    if (options.onBroadcast) {
      options.onBroadcast(room, event, payload);
    }
    res.json({ ok: true });
  });

  return app;
}
