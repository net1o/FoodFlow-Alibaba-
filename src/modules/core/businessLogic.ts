import type {
  Branch,
  Coupon,
  OrderItem,
  OrderStatus,
  OrderType,
  Product,
  Worker,
  WorkerAdvance,
  WorkerEarning,
} from '../../types/foodflow.ts';
import { canTransitionOrder } from '../../types/foodflow.ts';

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatPKR(val: number): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `Rs. ${safe.toLocaleString('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface QuoteItemInput {
  productId: string;
  variantId?: string;
  addonIds?: string[];
  quantity: number;
  specialInstructions?: string;
}

export interface AuthoritativeQuoteResult {
  valid: boolean;
  error?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  distanceKm: number;
  prepTimeMinutes: number;
  appliedCouponCode?: string;
}

export function computeAuthoritativeQuote(params: {
  branch: Branch;
  products: Product[];
  coupons: Coupon[];
  orderType: OrderType;
  items: QuoteItemInput[];
  deliveryLat?: number;
  deliveryLng?: number;
  couponCode?: string;
}): AuthoritativeQuoteResult {
  const { branch, products, coupons, orderType, items, deliveryLat, deliveryLng, couponCode } =
    params;

  if (!branch.isActive) {
    return {
      valid: false,
      error: `${branch.name} is currently closed for orders.`,
      items: [],
      subtotal: 0,
      discountAmount: 0,
      deliveryFee: 0,
      taxAmount: 0,
      totalAmount: 0,
      distanceKm: 0,
      prepTimeMinutes: 0,
    };
  }

  if (!items || items.length === 0) {
    return {
      valid: false,
      error: 'Order must contain at least one item.',
      items: [],
      subtotal: 0,
      discountAmount: 0,
      deliveryFee: 0,
      taxAmount: 0,
      totalAmount: 0,
      distanceKm: 0,
      prepTimeMinutes: 0,
    };
  }

  let distanceKm = 0;
  if (orderType === 'DELIVERY') {
    if (
      typeof deliveryLat !== 'number' ||
      typeof deliveryLng !== 'number' ||
      !Number.isFinite(deliveryLat) ||
      !Number.isFinite(deliveryLng) ||
      deliveryLat < -90 ||
      deliveryLat > 90 ||
      deliveryLng < -180 ||
      deliveryLng > 180
    ) {
      return {
        valid: false,
        error: 'Valid delivery coordinates are required to validate coverage.',
        items: [],
        subtotal: 0,
        discountAmount: 0,
        deliveryFee: 0,
        taxAmount: 0,
        totalAmount: 0,
        distanceKm: 0,
        prepTimeMinutes: 0,
      };
    }
    distanceKm = roundMoney(haversineKm(branch.lat, branch.lng, deliveryLat, deliveryLng));
    if (distanceKm > branch.deliveryRadiusKm) {
      return {
        valid: false,
        error: `Delivery address is ${distanceKm} km away, outside ${branch.name}'s ${branch.deliveryRadiusKm} km coverage radius.`,
        items: [],
        subtotal: 0,
        discountAmount: 0,
        deliveryFee: 0,
        taxAmount: 0,
        totalAmount: 0,
        distanceKm,
        prepTimeMinutes: 0,
      };
    }
  }

  const productMap: Record<string, Product> = {};
  for (const p of products) {
    productMap[p.id] = p;
  }

  const resolvedItems: OrderItem[] = [];
  let subtotalCents = 0;
  let maxPrepTime = 12;

  for (const input of items) {
    const prod = productMap[input.productId];
    if (!prod || !prod.isAvailable) {
      return {
        valid: false,
        error: `Product ${input.productId} is unavailable.`,
        items: [],
        subtotal: 0,
        discountAmount: 0,
        deliveryFee: 0,
        taxAmount: 0,
        totalAmount: 0,
        distanceKm,
        prepTimeMinutes: 0,
      };
    }

    const rawQty = Number.isFinite(input.quantity) ? input.quantity : 1;
    const qty = Math.max(1, Math.min(100, Math.floor(rawQty)));
    let unitPrice = prod.basePrice;
    let variantName: string | undefined;
    if (input.variantId && prod.variants) {
      const v = prod.variants.find((vr) => vr.id === input.variantId);
      if (v) {
        unitPrice += v.priceDelta;
        variantName = v.name;
      }
    }

    const addonNames: string[] = [];
    const validAddonIds: string[] = [];
    if (input.addonIds && prod.addons) {
      for (const aid of input.addonIds) {
        const addon = prod.addons.find((a) => a.id === aid);
        if (addon) {
          unitPrice += addon.price;
          addonNames.push(addon.name);
          validAddonIds.push(addon.id);
        }
      }
    }

    unitPrice = roundMoney(unitPrice);
    const lineCents = Math.round(unitPrice * 100) * qty;
    subtotalCents += lineCents;
    if (prod.prepTimeMinutes > maxPrepTime) maxPrepTime = prod.prepTimeMinutes;

    resolvedItems.push({
      productId: prod.id,
      productName: prod.name,
      variantId: input.variantId,
      variantName,
      addonIds: validAddonIds,
      addonNames,
      quantity: qty,
      unitPrice,
      lineTotal: roundMoney(lineCents / 100),
      specialInstructions: input.specialInstructions?.slice(0, 200),
      completed: false,
    });
  }

  const subtotal = roundMoney(subtotalCents / 100);

  let discountAmount = 0;
  let appliedCouponCode: string | undefined;
  if (couponCode && couponCode.trim()) {
    const normalized = couponCode.trim().toUpperCase();
    const coupon = coupons.find((c) => c.code.toUpperCase() === normalized && c.isActive);
    if (!coupon) {
      return {
        valid: false,
        error: `Coupon "${normalized}" is invalid or expired.`,
        items: resolvedItems,
        subtotal,
        discountAmount: 0,
        deliveryFee: 0,
        taxAmount: 0,
        totalAmount: 0,
        distanceKm,
        prepTimeMinutes: maxPrepTime,
      };
    }
    if (subtotal < coupon.minOrderAmount) {
      return {
        valid: false,
        error: `Minimum order of ${formatPKR(coupon.minOrderAmount)} required for ${coupon.code}.`,
        items: resolvedItems,
        subtotal,
        discountAmount: 0,
        deliveryFee: 0,
        taxAmount: 0,
        totalAmount: 0,
        distanceKm,
        prepTimeMinutes: maxPrepTime,
      };
    }
    if (coupon.discountType === 'PERCENT') {
      discountAmount = roundMoney((subtotal * coupon.discountValue) / 100);
      if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
        discountAmount = coupon.maxDiscount;
      }
    } else {
      discountAmount = roundMoney(Math.min(subtotal, coupon.discountValue));
    }
    appliedCouponCode = coupon.code;
  }

  let deliveryFee = 0;
  if (orderType === 'DELIVERY') {
    if (branch.freeDeliveryThreshold > 0 && subtotal >= branch.freeDeliveryThreshold) {
      deliveryFee = 0;
    } else {
      deliveryFee = roundMoney(branch.baseDeliveryFee + distanceKm * branch.perKmDeliveryFee);
    }
  }

  const taxableBase = Math.max(0, roundMoney(subtotal - discountAmount));
  const taxAmount = roundMoney(taxableBase * branch.taxRate);
  const totalAmount = roundMoney(taxableBase + deliveryFee + taxAmount);

  return {
    valid: true,
    items: resolvedItems,
    subtotal,
    discountAmount,
    deliveryFee,
    taxAmount,
    totalAmount,
    distanceKm,
    prepTimeMinutes: maxPrepTime,
    appliedCouponCode,
  };
}

export interface WorkerDispatchRecommendation {
  worker: Worker;
  score: number;
  distanceKm: number;
  reason: string;
}

export function scoreWorkerAssignments(params: {
  workers: Worker[];
  branch: Branch;
  assignmentType: 'KITCHEN' | 'RIDER';
  priority?: 'NORMAL' | 'HIGH';
  deliveryLat?: number;
  deliveryLng?: number;
  excludedWorkerIds?: string[];
}): WorkerDispatchRecommendation[] {
  const { workers, branch, assignmentType, priority, deliveryLat, deliveryLng, excludedWorkerIds } =
    params;
  const targetRole = assignmentType === 'KITCHEN' ? 'kitchen_staff' : 'rider';
  const excluded = new Set(excludedWorkerIds || []);

  const eligible = workers.filter(
    (w) =>
      w.branchId === branch.id &&
      w.role === targetRole &&
      w.isAvailable &&
      !excluded.has(w.id)
  );

  return eligible
    .map((worker) => {
      const wLat = worker.lat ?? branch.lat;
      const wLng = worker.lng ?? branch.lng;
      const distToBranch = haversineKm(wLat, wLng, branch.lat, branch.lng);
      const distToCustomer =
        assignmentType === 'RIDER' && deliveryLat !== undefined && deliveryLng !== undefined
          ? haversineKm(branch.lat, branch.lng, deliveryLat, deliveryLng)
          : 0;
      const totalDistance = roundMoney(distToBranch + distToCustomer * 0.25);

      const workloadPenalty = worker.activeTaskCount * (priority === 'HIGH' ? 22 : 18);
      const distancePenalty = assignmentType === 'RIDER' ? distToBranch * 6 : 0;
      const score = Math.max(1, Math.round(100 - workloadPenalty - distancePenalty));

      const reason =
        worker.activeTaskCount === 0
          ? assignmentType === 'RIDER'
            ? `Idle rider · ${roundMoney(distToBranch)} km from store`
            : 'Idle kitchen station · ready immediately'
          : `${worker.activeTaskCount} active task(s) · ${roundMoney(distToBranch)} km away`;

      return { worker, score, distanceKm: totalDistance, reason };
    })
    .sort((a, b) => b.score - a.score);
}

export function calculateDailyClosing(params: {
  expectedCash: number;
  countedCash: number;
  digitalTotal: number;
  refundTotal: number;
  expensesTotal: number;
}) {
  const expectedCash = roundMoney(params.expectedCash);
  const countedCash = roundMoney(params.countedCash);
  const digitalTotal = roundMoney(params.digitalTotal);
  const refundTotal = roundMoney(params.refundTotal);
  const expensesTotal = roundMoney(params.expensesTotal);
  const variance = roundMoney(countedCash - expectedCash);
  const closingBalance = roundMoney(countedCash + digitalTotal - refundTotal - expensesTotal);

  return {
    expectedCash,
    countedCash,
    variance,
    digitalTotal,
    refundTotal,
    expensesTotal,
    closingBalance,
  };
}

export function calculateWeeklySettlement(params: {
  workerId: string;
  earnings: WorkerEarning[];
  advances: WorkerAdvance[];
}) {
  const unsettledEarnings = params.earnings.filter(
    (e) => e.workerId === params.workerId && !e.settled
  );
  const unsettledAdvances = params.advances.filter(
    (a) => a.workerId === params.workerId && !a.settled
  );

  const grossEarnings = roundMoney(
    unsettledEarnings.reduce((acc, e) => acc + e.amount, 0)
  );
  const totalAdvances = roundMoney(
    unsettledAdvances.reduce((acc, a) => acc + a.amount, 0)
  );
  const netPayable = roundMoney(Math.max(0, grossEarnings - totalAdvances));

  return {
    earningIds: unsettledEarnings.map((e) => e.id),
    advanceIds: unsettledAdvances.map((a) => a.id),
    grossEarnings,
    totalAdvances,
    netPayable,
  };
}

export function validateStatusTransition(
  from: OrderStatus,
  to: OrderStatus,
  orderType: OrderType
): { allowed: boolean; reason?: string } {
  if (!canTransitionOrder(from, to, orderType)) {
    return {
      allowed: false,
      reason: `Transition from ${from} to ${to} is not valid for ${orderType} orders.`,
    };
  }
  return { allowed: true };
}
