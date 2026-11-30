import assert from 'node:assert/strict';
import {
  calculateDailyClosing,
  calculateWeeklySettlement,
  computeAuthoritativeQuote,
  formatPKR,
  haversineKm,
  roundMoney,
  scoreWorkerAssignments,
  validateStatusTransition,
} from '../src/modules/core/businessLogic.ts';
import {
  FOODFLOW_ORG,
  SEED_BRANCHES,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_RECIPES,
  SEED_WORKERS,
} from '../src/modules/catalog/seedData.ts';
import type { WorkerAdvance, WorkerEarning } from '../src/types/foodflow.ts';

function runAllAlibabaVerifications() {
  assert.equal(FOODFLOW_ORG.name, 'Ali Baba Samosa Chat');
  assert.equal(FOODFLOW_ORG.city, 'Islamabad');
  assert.equal(FOODFLOW_ORG.currency, 'PKR');
  assert.equal(SEED_BRANCHES.length, 1, 'Single Islamabad main branch must be configured');

  const mainStore = SEED_BRANCHES[0];
  assert.equal(mainStore.id, 'branch-alibaba-main');
  assert.equal(mainStore.code, 'ISB-MAIN');

  // 1. Authoritative Server-Side Pricing & Tax Calculation (PKR)
  // Aloo Samosa Pack base = 200 + 12pc mix(+380) + Mix Rolls(+160) = 740 each * 3 = 2220 PKR (> 1500 free delivery!)
  const q1 = computeAuthoritativeQuote({
    branch: mainStore,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    orderType: 'DELIVERY',
    items: [
      {
        productId: 'prod-aloo-samosa',
        variantId: 'var-12pc-mix',
        addonIds: ['add-free-chana', 'add-mix-rolls'],
        quantity: 3,
      },
    ],
    deliveryLat: 33.6625, // Park Road, Chak Shahzad, Islamabad
    deliveryLng: 73.151,
  });
  assert.equal(q1.valid, true);
  assert.equal(q1.subtotal, 2220);
  assert.equal(q1.deliveryFee, 0, 'Free delivery threshold Rs. 1,500 should waive delivery fee');
  assert.equal(q1.taxAmount, roundMoney(2220 * mainStore.taxRate));
  assert.equal(q1.totalAmount, roundMoney(2220 + q1.taxAmount));

  // 2. Delivery Coverage Radius Validation (reject out-of-range F-10 Markaz Islamabad > 12 km)
  const qOutOfRange = computeAuthoritativeQuote({
    branch: mainStore,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    orderType: 'DELIVERY',
    items: [{ productId: 'prod-aloo-samosa', quantity: 1 }],
    deliveryLat: 33.691,
    deliveryLng: 73.011,
  });
  assert.equal(qOutOfRange.valid, false);
  assert.ok(qOutOfRange.error?.includes('outside'));

  // 3. Pickup Order waives delivery fee and skips coordinates requirement
  const qPickup = computeAuthoritativeQuote({
    branch: mainStore,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    orderType: 'PICKUP',
    items: [{ productId: 'prod-event-platter', quantity: 1 }],
  });
  assert.equal(qPickup.valid, true);
  assert.equal(qPickup.deliveryFee, 0);

  // 4. Coupon Validation (Min Order Rs. 800 & Percent Cap Rs. 350 for SAMOSA15)
  const qCouponTooLow = computeAuthoritativeQuote({
    branch: mainStore,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    orderType: 'PICKUP',
    items: [{ productId: 'prod-aloo-samosa', quantity: 1 }], // Rs. 200 < Rs. 800
    couponCode: 'SAMOSA15',
  });
  assert.equal(qCouponTooLow.valid, false);

  const qCouponValid = computeAuthoritativeQuote({
    branch: mainStore,
    products: SEED_PRODUCTS,
    coupons: SEED_COUPONS,
    orderType: 'PICKUP',
    items: [{ productId: 'prod-event-platter', quantity: 1 }], // Rs. 1,200 -> 15% = 180
    couponCode: 'SAMOSA15',
  });
  assert.equal(qCouponValid.valid, true);
  assert.equal(qCouponValid.discountAmount, 180);

  // 5. Strict Delivery State Machine
  assert.equal(validateStatusTransition('NEW', 'DELIVERED', 'DELIVERY').allowed, false);
  assert.equal(validateStatusTransition('PREPARING', 'READY_FOR_PICKUP', 'DELIVERY').allowed, false);
  assert.equal(validateStatusTransition('PREPARING', 'READY', 'DELIVERY').allowed, true);
  assert.equal(validateStatusTransition('READY', 'OUT_FOR_DELIVERY', 'DELIVERY').allowed, true);
  assert.equal(validateStatusTransition('OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY').allowed, true);

  // 6. Strict Pickup State Machine
  assert.equal(validateStatusTransition('PREPARING', 'READY', 'PICKUP').allowed, false);
  assert.equal(validateStatusTransition('PREPARING', 'READY_FOR_PICKUP', 'PICKUP').allowed, true);
  assert.equal(validateStatusTransition('READY_FOR_PICKUP', 'COLLECTED', 'PICKUP').allowed, true);
  assert.equal(validateStatusTransition('DELIVERED', 'CANCELLED', 'DELIVERY').allowed, false);

  // 7. Smart Worker Assignment Engine (prefers idle Islamabad rider Bilal Ahmed)
  const riderRecs = scoreWorkerAssignments({
    workers: SEED_WORKERS,
    branch: mainStore,
    assignmentType: 'RIDER',
    priority: 'HIGH',
    deliveryLat: 33.6625,
    deliveryLng: 73.151,
  });
  assert.equal(riderRecs.length, 2);
  assert.equal(riderRecs[0].worker.id, 'wrk-asc-rider1', 'Idle rider Bilal Ahmed should rank #1');

  // 8. Reassignment exclusion after worker rejection returns Hamza Raza
  const riderAfterReject = scoreWorkerAssignments({
    workers: SEED_WORKERS,
    branch: mainStore,
    assignmentType: 'RIDER',
    excludedWorkerIds: ['wrk-asc-rider1'],
  });
  assert.equal(riderAfterReject.length, 1);
  assert.equal(riderAfterReject[0].worker.id, 'wrk-asc-rider2');

  // 9. Kitchen Assignment prefers idle Sajid Hussain over busy Ustad Rashid Ali
  const kitchenRecs = scoreWorkerAssignments({
    workers: SEED_WORKERS,
    branch: mainStore,
    assignmentType: 'KITCHEN',
  });
  assert.ok(kitchenRecs.every((r) => r.worker.branchId === mainStore.id));
  assert.equal(kitchenRecs[0].worker.id, 'wrk-asc-chef2', 'Idle Sajid Hussain ranks #1');

  // 10. Recipe Inventory Deduction Math Check
  const samosaRecipe = SEED_RECIPES.find((r) => r.productId === 'prod-aloo-samosa')!;
  const qtyOrdered = 4;
  const potatoDeducted = roundMoney(
    samosaRecipe.items.find((i) => i.ingredientId === 'ing-potato')!.qty * qtyOrdered
  );
  assert.equal(potatoDeducted, 1.4);

  // 11. Daily Branch Cash & COD Closing Math (PKR)
  const closing = calculateDailyClosing({
    expectedCash: 18500,
    countedCash: 18250,
    digitalTotal: 14200,
    refundTotal: 360,
    expensesTotal: 1400,
  });
  assert.equal(closing.variance, -250);
  assert.equal(closing.closingBalance, 30690);

  // 12. Weekly Worker Settlement Calculation (PKR)
  const earnings: WorkerEarning[] = [
    {
      id: 'e1',
      orgId: 'org-foodflow',
      branchId: 'branch-alibaba-main',
      workerId: 'wrk-asc-rider1',
      type: 'SHIFT_WAGE',
      amount: 1600,
      settled: false,
      createdAt: null,
    },
    {
      id: 'e2',
      orgId: 'org-foodflow',
      branchId: 'branch-alibaba-main',
      workerId: 'wrk-asc-rider1',
      type: 'ORDER_INCENTIVE',
      amount: 350,
      settled: false,
      createdAt: null,
    },
    {
      id: 'e3',
      orgId: 'org-foodflow',
      branchId: 'branch-alibaba-main',
      workerId: 'wrk-asc-rider1',
      type: 'SHIFT_WAGE',
      amount: 1600,
      settled: true,
      createdAt: null,
    },
  ];
  const advances: WorkerAdvance[] = [
    {
      id: 'a1',
      orgId: 'org-foodflow',
      branchId: 'branch-alibaba-main',
      workerId: 'wrk-asc-rider1',
      type: 'ADVANCE',
      amount: 450,
      reason: 'Petrol advance',
      approvedByUid: 'admin',
      settled: false,
      createdAt: null,
    },
  ];
  const settlement = calculateWeeklySettlement({
    workerId: 'wrk-asc-rider1',
    earnings,
    advances,
  });
  assert.equal(settlement.grossEarnings, 1950);
  assert.equal(settlement.totalAdvances, 450);
  assert.equal(settlement.netPayable, 1500);
  assert.deepEqual(settlement.earningIds, ['e1', 'e2']);

  // 13. Haversine distance & PKR formatting check
  const distFarashToTramri = haversineKm(mainStore.lat, mainStore.lng, 33.6438, 73.1795);
  assert.ok(distFarashToTramri < 2);
  assert.equal(formatPKR(1200), 'Rs. 1,200');

  console.log(
    '✅ All Ali Baba Samosa Chat (Farash Town, Islamabad, PKR) domain, pricing, coverage, dispatch, inventory, and payroll assertions passed.'
  );
}

runAllAlibabaVerifications();
