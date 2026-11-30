import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../../lib/firebase.ts';
import { handleFirestoreError, OperationType } from '../../lib/firestoreErrors.ts';
import type {
  Branch,
  BranchInventoryItem,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  Recipe,
  Worker,
  WorkerAdvance,
  WorkerEarning,
} from '../../types/foodflow.ts';
import {
  FOODFLOW_ORG,
  SEED_BRANCHES,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_INGREDIENTS,
  SEED_PRODUCTS,
  SEED_RECIPES,
  SEED_SUPPLIERS,
  SEED_WORKERS,
} from '../catalog/seedData.ts';
import {
  calculateDailyClosing,
  calculateWeeklySettlement,
  formatPKR,
  roundMoney,
} from './businessLogic.ts';

function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function authFetch(url: string, body: unknown) {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function broadcastRealtime(room: string, event: string, payload: unknown) {
  try {
    if (!auth.currentUser) return;
    await authFetch('/api/realtime/broadcast', { room, event, payload });
  } catch {
    // Non-blocking realtime notification (Firestore onSnapshot handles primary realtime delivery)
  }
}

export async function recordAuditLog(params: {
  actorUid: string;
  actorEmail?: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  branchId?: string;
  details?: string;
}) {
  const id = genId('aud');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      id,
      orgId: FOODFLOW_ORG.id,
      ...(params.branchId ? { branchId: params.branchId } : {}),
      actorUid: params.actorUid,
      ...(params.actorEmail ? { actorEmail: params.actorEmail } : {}),
      actorRole: params.actorRole,
      action: params.action.slice(0, 80),
      entityType: params.entityType.slice(0, 60),
      entityId: params.entityId,
      ...(params.details ? { details: params.details.slice(0, 400) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `auditLogs/${id}`);
  }
}

export async function createNotification(params: {
  branchId?: string;
  targetUid?: string;
  title: string;
  body: string;
  type?: string;
}) {
  const id = genId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      orgId: FOODFLOW_ORG.id,
      ...(params.branchId ? { branchId: params.branchId } : {}),
      ...(params.targetUid ? { targetUid: params.targetUid } : {}),
      title: params.title.slice(0, 140),
      body: params.body.slice(0, 320),
      ...(params.type ? { type: params.type.slice(0, 40) } : {}),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

const LEGACY_COLLECTIONS_TO_PRUNE = [
  'branches',
  'menuCategories',
  'products',
  'coupons',
  'workers',
  'ingredients',
  'suppliers',
  'recipes',
  'branchInventory',
];

function applyAlibabaSeedDocuments(
  batch: ReturnType<typeof writeBatch>,
  actorUid: string,
  actorEmail: string
) {
  batch.set(doc(db, 'organizations', FOODFLOW_ORG.id), {
    ...FOODFLOW_ORG,
    updatedAt: serverTimestamp(),
  });

  for (const branch of SEED_BRANCHES) {
    batch.set(doc(db, 'branches', branch.id), {
      ...branch,
      createdAt: serverTimestamp(),
    });
  }

  for (const cat of SEED_CATEGORIES) {
    batch.set(doc(db, 'menuCategories', cat.id), cat);
  }

  for (const prod of SEED_PRODUCTS) {
    batch.set(doc(db, 'products', prod.id), {
      ...prod,
      updatedAt: serverTimestamp(),
    });
  }

  for (const coupon of SEED_COUPONS) {
    batch.set(doc(db, 'coupons', coupon.id), coupon);
  }

  for (const worker of SEED_WORKERS) {
    batch.set(doc(db, 'workers', worker.id), worker);
  }

  const today = new Date().toISOString().slice(0, 10);
  for (const worker of SEED_WORKERS) {
    const shiftId = `shf-${worker.id}-${today}`;
    batch.set(doc(db, 'workerShifts', shiftId), {
      id: shiftId,
      orgId: FOODFLOW_ORG.id,
      branchId: worker.branchId,
      workerId: worker.id,
      shiftDate: today,
      startTime: '11:00',
      endTime: '23:00',
      status: 'CLOCKED_IN',
      clockInAt: serverTimestamp(),
    });
  }

  for (const ing of SEED_INGREDIENTS) {
    batch.set(doc(db, 'ingredients', ing.id), ing);
  }
  for (const sup of SEED_SUPPLIERS) {
    batch.set(doc(db, 'suppliers', sup.id), sup);
  }
  for (const rec of SEED_RECIPES) {
    batch.set(doc(db, 'recipes', rec.id), rec);
  }

  for (const branch of SEED_BRANCHES) {
    for (const ing of SEED_INGREDIENTS) {
      const invId = `inv-${branch.id}-${ing.id}`;
      const initialQty =
        ing.id === 'ing-qeema'
          ? 9 // Low stock alert demo on Fresh Beef Qeema
          : ing.reorderPoint * 3;
      batch.set(doc(db, 'branchInventory', invId), {
        id: invId,
        orgId: FOODFLOW_ORG.id,
        branchId: branch.id,
        ingredientId: ing.id,
        ingredientName: ing.name,
        unit: ing.unit,
        quantityOnHand: initialQty,
        reorderPoint: ing.reorderPoint,
        updatedAt: serverTimestamp(),
      });
    }
  }

  // Two clean PKR operational seed orders (valid NEW status + atomic existsAfter payment/history)
  const order1Id = 'ord-isb-1001';
  batch.set(doc(db, 'orders', order1Id), {
    id: order1Id,
    orderNumber: 'ISB-1001',
    orgId: FOODFLOW_ORG.id,
    branchId: 'branch-alibaba-main',
    customerId: actorUid,
    customerName: 'Ayesha Siddiqui',
    customerPhone: '+92 300 5550821',
    orderType: 'DELIVERY',
    status: 'NEW',
    items: [
      {
        productId: 'prod-aloo-samosa',
        productName: 'Aloo & Chicken/Qeema Samosa Pack',
        variantId: 'var-12pc-mix',
        variantName: '12 Pieces Family Mix Pack',
        addonIds: ['add-free-chana', 'add-mix-rolls'],
        addonNames: ['Complimentary Lahori Chana & Chutney', '4 Crispy Mix Veg Spring Rolls'],
        quantity: 2,
        unitPrice: 740,
        lineTotal: 1480,
        completed: false,
      },
    ],
    subtotal: 1480,
    discountAmount: 0,
    deliveryFee: 160,
    taxAmount: 74,
    totalAmount: 1714,
    paymentMethod: 'EASYPAISA',
    paymentStatus: 'PENDING_VERIFICATION',
    paymentReference: 'EP-9823411205',
    paymentSenderPhone: '0345-5550821',
    deliveryAddress: 'Park Road, Chak Shahzad, Islamabad, Pakistan',
    deliveryLat: 33.6625,
    deliveryLng: 73.151,
    priority: 'HIGH',
    prepTimeMinutes: 8,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'orders', order1Id, 'statusHistory', 'hist-isb-1001'), {
    id: 'hist-isb-1001',
    orderId: order1Id,
    customerId: actorUid,
    fromStatus: 'CART',
    toStatus: 'NEW',
    changedByUid: actorUid,
    changedByRole: 'customer',
    reason: 'Sample EasyPaisa delivery order seeded for Farash Town branch',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'payments', 'pay-isb-1001'), {
    id: 'pay-isb-1001',
    orgId: FOODFLOW_ORG.id,
    branchId: 'branch-alibaba-main',
    orderId: order1Id,
    customerId: actorUid,
    method: 'EASYPAISA',
    amount: 1714,
    status: 'PENDING_VERIFICATION',
    idempotencyKey: 'seed-pay-isb-1001',
    gatewayRef: 'EP-9823411205',
    senderPhone: '0345-5550821',
    createdAt: serverTimestamp(),
  });

  const order2Id = 'ord-isb-1002';
  batch.set(doc(db, 'orders', order2Id), {
    id: order2Id,
    orderNumber: 'ISB-1002',
    orgId: FOODFLOW_ORG.id,
    branchId: 'branch-alibaba-main',
    customerId: actorUid,
    customerName: 'Usman Tariq',
    customerPhone: '+92 321 5550445',
    orderType: 'PICKUP',
    status: 'NEW',
    items: [
      {
        productId: 'prod-event-platter',
        productName: 'Farash Town Shadi & Mehman Catering Box',
        variantId: 'var-mehman-24',
        variantName: '24-Piece Tea-Time Mehman Box',
        addonIds: ['add-1kg-jalebi'],
        addonNames: ['1 Kg Hot Desi Ghee Jalebi'],
        quantity: 1,
        unitPrice: 1800,
        lineTotal: 1800,
        completed: false,
      },
    ],
    subtotal: 1800,
    discountAmount: 0,
    deliveryFee: 0,
    taxAmount: 90,
    totalAmount: 1890,
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    priority: 'NORMAL',
    prepTimeMinutes: 18,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'orders', order2Id, 'statusHistory', 'hist-isb-1002'), {
    id: 'hist-isb-1002',
    orderId: order2Id,
    customerId: actorUid,
    fromStatus: 'CART',
    toStatus: 'NEW',
    changedByUid: actorUid,
    changedByRole: 'customer',
    reason: 'Sample counter pickup order seeded',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workerEarnings', 'ern-asc-1'), {
    id: 'ern-asc-1',
    orgId: FOODFLOW_ORG.id,
    branchId: 'branch-alibaba-main',
    workerId: 'wrk-asc-chef1',
    type: 'SHIFT_WAGE',
    amount: 2400,
    description: 'Base Kitchen Shift — Alibaba Samosa Center',
    settled: false,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workerEarnings', 'ern-asc-2'), {
    id: 'ern-asc-2',
    orgId: FOODFLOW_ORG.id,
    branchId: 'branch-alibaba-main',
    workerId: 'wrk-asc-rider1',
    type: 'SHIFT_WAGE',
    amount: 1600,
    description: 'Base Rider Shift — Alibaba Samosa Center',
    settled: false,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workerAdvances', 'adv-asc-1'), {
    id: 'adv-asc-1',
    orgId: FOODFLOW_ORG.id,
    branchId: 'branch-alibaba-main',
    workerId: 'wrk-asc-rider1',
    type: 'ADVANCE',
    amount: 500,
    reason: 'Bike petrol advance',
    approvedByUid: actorUid,
    settled: false,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'branchExpenses', 'exp-asc-1'), {
    id: 'exp-asc-1',
    orgId: FOODFLOW_ORG.id,
    branchId: 'branch-alibaba-main',
    category: 'Fresh Produce',
    description: 'Morning fresh potatoes, coriander, green chilies & mint',
    amount: 4850,
    recordedByUid: actorUid,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'auditLogs', genId('aud-seed')), {
    id: genId('aud-seed'),
    orgId: FOODFLOW_ORG.id,
    actorUid,
    actorEmail,
    actorRole: 'super_admin',
    action: 'ALIBABA_PAKISTAN_SYNCED',
    entityType: 'Organization',
    entityId: FOODFLOW_ORG.id,
    details: 'Synced single-branch Ali Baba Samosa Chat (Farash Town, Islamabad, PKR, EasyPaisa/JazzCash/COD).',
    createdAt: serverTimestamp(),
  });
}

let seedingInProgress = false;

export async function seedInitialWorkspaceIfEmpty(actorUid: string, actorEmail: string) {
  if (seedingInProgress) return;
  seedingInProgress = true;
  try {
    const branchesSnap = await getDocs(query(collection(db, 'branches'), limit(5)));
    const hasLegacyBranches = branchesSnap.docs.some((d) => {
      const data = d.data() as Partial<Branch>;
      return (
        ['branch-soma', 'branch-mission', 'branch-marina'].includes(d.id) ||
        data.code === 'ASC-MAIN' ||
        (typeof data.lat === 'number' && data.lat < 33)
      );
    });

    if (!branchesSnap.empty && !hasLegacyBranches) {
      return;
    }

    if (hasLegacyBranches) {
      await resetToAlibabaPakistanCatalog(actorUid, actorEmail);
      return;
    }

    const batch = writeBatch(db);
    applyAlibabaSeedDocuments(batch, actorUid, actorEmail);
    await batch.commit();
  } catch (err) {
    console.error('Seed warning:', err);
  } finally {
    seedingInProgress = false;
  }
}

export async function resetToAlibabaPakistanCatalog(actorUid: string, actorEmail: string) {
  const batch = writeBatch(db);
  for (const colName of LEGACY_COLLECTIONS_TO_PRUNE) {
    const snap = await getDocs(collection(db, colName));
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
  }
  applyAlibabaSeedDocuments(batch, actorUid, actorEmail);
  await batch.commit();
}

export async function placeVerifiedOrder(params: {
  branch: Branch;
  customerId: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  items: {
    productId: string;
    variantId?: string;
    addonIds?: string[];
    quantity: number;
    specialInstructions?: string;
  }[];
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  paymentSenderPhone?: string;
  deliveryAddress?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  couponCode?: string;
  specialInstructions?: string;
  idempotencyKey: string;
}): Promise<{ orderId: string; orderNumber: string }> {
  // 1. Authoritative server-side price, coverage & tax verification
  const quoteRes = await fetch('/api/orders/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      branchId: params.branch.id,
      orderType: params.orderType,
      items: params.items,
      deliveryLat: params.deliveryLat,
      deliveryLng: params.deliveryLng,
      couponCode: params.couponCode,
    }),
  });
  const quote = await quoteRes.json();
  if (!quoteRes.ok || !quote.valid) {
    throw new Error(quote.error || 'Unable to verify order pricing.');
  }

  const orderId = genId('ord');
  const orderNumber = `ASC-${Math.floor(1000 + (Date.now() % 9000))}`;
  let gatewayRef: string | undefined = params.paymentReference;
  let paymentId: string | undefined;
  let verifiedStatus: string | undefined;

  if (
    params.paymentMethod === 'EASYPAISA' ||
    params.paymentMethod === 'JAZZCASH' ||
    params.paymentMethod === 'DIGITAL'
  ) {
    const payVerification = await authFetch('/api/payments/verify', {
      idempotencyKey: params.idempotencyKey,
      orderId,
      amount: quote.totalAmount,
      method: params.paymentMethod,
      transactionRef: params.paymentReference,
      senderPhone: params.paymentSenderPhone,
    });
    gatewayRef = payVerification.gatewayRef;
    paymentId = payVerification.paymentId;
    verifiedStatus = payVerification.status;
  }

  const orderPaymentStatus =
    params.paymentMethod === 'COD'
      ? 'UNPAID'
      : params.paymentMethod === 'DIGITAL' || verifiedStatus === 'VERIFIED'
      ? 'PAID'
      : 'PENDING_VERIFICATION';

  const orderDoc = {
    id: orderId,
    orderNumber,
    orgId: FOODFLOW_ORG.id,
    branchId: params.branch.id,
    customerId: params.customerId,
    customerName: params.customerName.slice(0, 120),
    customerPhone: params.customerPhone.slice(0, 40),
    orderType: params.orderType,
    status: 'NEW',
    items: quote.items,
    subtotal: quote.subtotal,
    discountAmount: quote.discountAmount,
    deliveryFee: quote.deliveryFee,
    taxAmount: quote.taxAmount,
    totalAmount: quote.totalAmount,
    ...(quote.appliedCouponCode ? { couponCode: quote.appliedCouponCode } : {}),
    paymentMethod: params.paymentMethod,
    paymentStatus: orderPaymentStatus,
    ...(gatewayRef ? { paymentReference: gatewayRef.slice(0, 128) } : {}),
    ...(params.paymentSenderPhone
      ? { paymentSenderPhone: params.paymentSenderPhone.slice(0, 40) }
      : {}),
    ...(params.deliveryAddress ? { deliveryAddress: params.deliveryAddress.slice(0, 300) } : {}),
    ...(typeof params.deliveryLat === 'number' ? { deliveryLat: params.deliveryLat } : {}),
    ...(typeof params.deliveryLng === 'number' ? { deliveryLng: params.deliveryLng } : {}),
    ...(params.specialInstructions
      ? { specialInstructions: params.specialInstructions.slice(0, 400) }
      : {}),
    priority: 'NORMAL',
    prepTimeMinutes: quote.prepTimeMinutes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderDoc);

    const histId = genId('hist');
    batch.set(doc(db, 'orders', orderId, 'statusHistory', histId), {
      id: histId,
      orderId,
      customerId: params.customerId,
      fromStatus: 'CART',
      toStatus: 'NEW',
      changedByUid: params.customerId,
      changedByRole: 'customer',
      reason: `Order placed via ${params.orderType} (${params.paymentMethod})`,
      createdAt: serverTimestamp(),
    });

    if (params.paymentMethod !== 'COD' && paymentId) {
      batch.set(doc(db, 'payments', paymentId), {
        id: paymentId,
        orgId: FOODFLOW_ORG.id,
        branchId: params.branch.id,
        orderId,
        customerId: params.customerId,
        method: params.paymentMethod,
        amount: quote.totalAmount,
        status: verifiedStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING_VERIFICATION',
        idempotencyKey: params.idempotencyKey,
        gatewayRef: gatewayRef || '',
        ...(params.paymentSenderPhone
          ? { senderPhone: params.paymentSenderPhone.slice(0, 40) }
          : {}),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
  }

  await createNotification({
    branchId: params.branch.id,
    targetUid: params.customerId,
    title: `Order ${orderNumber} placed`,
    body: `Sent to ${params.branch.name}. Total: ${formatPKR(quote.totalAmount)}.`,
    type: 'ORDER_CREATED',
  });

  await broadcastRealtime(`branch:${params.branch.id}`, 'order:created', {
    orderId,
    orderNumber,
    branchId: params.branch.id,
  });

  return { orderId, orderNumber };
}

export async function verifyOrderWalletPayment(params: {
  order: Order;
  approved: boolean;
  actorUid: string;
  actorRole: string;
  actorEmail?: string;
}) {
  const { order, approved, actorUid, actorRole } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      paymentStatus: approved ? 'PAID' : 'UNPAID',
      updatedAt: serverTimestamp(),
    });

    const paySnap = await getDocs(query(collection(db, 'payments'), where('orderId', '==', order.id)));
    for (const pDoc of paySnap.docs) {
      batch.update(pDoc.ref, {
        status: approved ? 'VERIFIED' : 'FAILED',
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }

  await recordAuditLog({
    actorUid,
    actorEmail: params.actorEmail,
    actorRole,
    action: approved ? 'WALLET_PAYMENT_VERIFIED' : 'WALLET_PAYMENT_REJECTED',
    entityType: 'Order',
    entityId: order.id,
    branchId: order.branchId,
    details: `${order.orderNumber} (${order.paymentMethod} TID ${order.paymentReference || 'N/A'}) marked ${
      approved ? 'PAID' : 'UNPAID'
    }`,
  });
}

export async function transitionOrderStatus(params: {
  order: Order;
  toStatus: OrderStatus;
  actorUid: string;
  actorRole: string;
  actorEmail?: string;
  reason?: string;
  recipes: Recipe[];
  inventory: BranchInventoryItem[];
  workers: Worker[];
  codCollected?: number;
  codDeposited?: boolean;
}) {
  const { order, toStatus, actorUid, actorRole, reason } = params;

  await authFetch('/api/orders/validate-transition', {
    fromStatus: order.status,
    toStatus,
    orderType: order.orderType,
  });

  const updates: Record<string, unknown> = {
    status: toStatus,
    updatedAt: serverTimestamp(),
  };
  if (toStatus === 'REJECTED' && reason) {
    updates.rejectionReason = reason.slice(0, 240);
  }
  if (typeof params.codCollected === 'number') {
    updates.codCollected = roundMoney(params.codCollected);
    updates.paymentStatus = 'PAID';
  }
  if (typeof params.codDeposited === 'boolean') {
    updates.codDeposited = params.codDeposited;
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), updates);

    const histId = genId('hist');
    batch.set(doc(db, 'orders', order.id, 'statusHistory', histId), {
      id: histId,
      orderId: order.id,
      customerId: order.customerId,
      fromStatus: order.status,
      toStatus,
      changedByUid: actorUid,
      changedByRole: actorRole,
      ...(reason ? { reason: reason.slice(0, 240) } : {}),
      createdAt: serverTimestamp(),
    });

    // Recipe-based inventory deduction when entering KITCHEN_QUEUED
    if (toStatus === 'KITCHEN_QUEUED' && order.status === 'BRANCH_ACCEPTED') {
      for (const item of order.items) {
        const recipe = params.recipes.find((r) => r.productId === item.productId);
        if (!recipe) continue;
        for (const rItem of recipe.items) {
          const inv = params.inventory.find(
            (b) => b.branchId === order.branchId && b.ingredientId === rItem.ingredientId
          );
          if (!inv) continue;
          const delta = roundMoney(rItem.qty * item.quantity);
          const nextQty = Math.max(0, roundMoney(inv.quantityOnHand - delta));
          batch.update(doc(db, 'branchInventory', inv.id), {
            quantityOnHand: nextQty,
            updatedAt: serverTimestamp(),
          });
          const txId = genId('invtx');
          batch.set(doc(db, 'inventoryTransactions', txId), {
            id: txId,
            orgId: FOODFLOW_ORG.id,
            branchId: order.branchId,
            ingredientId: inv.ingredientId,
            type: 'RECIPE_DEDUCTION',
            quantityDelta: -delta,
            referenceId: order.id,
            notes: `Order ${order.orderNumber} (${item.quantity}x ${item.productName})`,
            actorUid,
            createdAt: serverTimestamp(),
          });
        }
      }
    }

    // Reversal restock if cancelled while in kitchen queue
    if (toStatus === 'CANCELLED' && ['KITCHEN_QUEUED', 'PREPARING'].includes(order.status)) {
      for (const item of order.items) {
        const recipe = params.recipes.find((r) => r.productId === item.productId);
        if (!recipe) continue;
        for (const rItem of recipe.items) {
          const inv = params.inventory.find(
            (b) => b.branchId === order.branchId && b.ingredientId === rItem.ingredientId
          );
          if (!inv) continue;
          const delta = roundMoney(rItem.qty * item.quantity);
          batch.update(doc(db, 'branchInventory', inv.id), {
            quantityOnHand: roundMoney(inv.quantityOnHand + delta),
            updatedAt: serverTimestamp(),
          });
          const txId = genId('invtx');
          batch.set(doc(db, 'inventoryTransactions', txId), {
            id: txId,
            orgId: FOODFLOW_ORG.id,
            branchId: order.branchId,
            ingredientId: inv.ingredientId,
            type: 'REVERSAL_RESTOCK',
            quantityDelta: delta,
            referenceId: order.id,
            notes: `Cancelled order ${order.orderNumber} restock`,
            actorUid,
            createdAt: serverTimestamp(),
          });
        }
      }
    }

    // Record COD payment ledger when collected/delivered
    if (
      (toStatus === 'DELIVERED' || toStatus === 'COLLECTED') &&
      order.paymentMethod === 'COD' &&
      order.paymentStatus !== 'PAID'
    ) {
      const payId = genId('pay');
      batch.set(doc(db, 'payments', payId), {
        id: payId,
        orgId: FOODFLOW_ORG.id,
        branchId: order.branchId,
        orderId: order.id,
        customerId: order.customerId,
        method: 'COD',
        amount: roundMoney(params.codCollected ?? order.totalAmount),
        status: 'VERIFIED',
        idempotencyKey: `cod-${order.id}`,
        gatewayRef: 'CASH-ON-DELIVERY',
        createdAt: serverTimestamp(),
      });
    }

    // Credit worker per-order incentives on completion (never mixing COD cash with earnings)
    if (toStatus === 'DELIVERED' || toStatus === 'COLLECTED') {
      if (order.kitchenWorkerId) {
        const kw = params.workers.find((w) => w.id === order.kitchenWorkerId);
        if (kw && kw.perOrderIncentive > 0) {
          const ernId = genId('ern');
          batch.set(doc(db, 'workerEarnings', ernId), {
            id: ernId,
            orgId: FOODFLOW_ORG.id,
            branchId: order.branchId,
            workerId: kw.id,
            ...(kw.uid ? { workerUid: kw.uid } : {}),
            type: 'ORDER_INCENTIVE',
            amount: kw.perOrderIncentive,
            orderId: order.id,
            description: `Prep incentive for ${order.orderNumber}`,
            settled: false,
            createdAt: serverTimestamp(),
          });
        }
      }
      if (order.riderId && toStatus === 'DELIVERED') {
        const rider = params.workers.find((w) => w.id === order.riderId);
        if (rider) {
          if (rider.perOrderIncentive > 0) {
            const ernId = genId('ern');
            batch.set(doc(db, 'workerEarnings', ernId), {
              id: ernId,
              orgId: FOODFLOW_ORG.id,
              branchId: order.branchId,
              workerId: rider.id,
              ...(rider.uid ? { workerUid: rider.uid } : {}),
              type: 'ORDER_INCENTIVE',
              amount: rider.perOrderIncentive,
              orderId: order.id,
              description: `Delivery incentive for ${order.orderNumber}`,
              settled: false,
              createdAt: serverTimestamp(),
            });
          }
          batch.update(doc(db, 'workers', rider.id), {
            activeTaskCount: Math.max(0, rider.activeTaskCount - 1),
          });
        }
      }
    }

    if ((toStatus === 'READY' || toStatus === 'READY_FOR_PICKUP') && order.kitchenWorkerId) {
      const kw = params.workers.find((w) => w.id === order.kitchenWorkerId);
      if (kw) {
        batch.update(doc(db, 'workers', kw.id), {
          activeTaskCount: Math.max(0, kw.activeTaskCount - 1),
        });
      }
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }

  await recordAuditLog({
    actorUid,
    actorEmail: params.actorEmail,
    actorRole,
    action: `ORDER_STATUS_${toStatus}`,
    entityType: 'Order',
    entityId: order.id,
    branchId: order.branchId,
    details: `${order.orderNumber}: ${order.status} -> ${toStatus}${reason ? ` (${reason})` : ''}`,
  });

  await createNotification({
    branchId: order.branchId,
    targetUid: order.customerId,
    title: `Order ${order.orderNumber}: ${toStatus.replace(/_/g, ' ')}`,
    body: reason || `Your order status is now ${toStatus.replace(/_/g, ' ')}.`,
    type: 'ORDER_STATUS',
  });

  await broadcastRealtime(`branch:${order.branchId}`, 'order:status_changed', {
    orderId: order.id,
    status: toStatus,
  });
}

export async function assignWorkerToOrder(params: {
  order: Order;
  worker: Worker;
  assignmentType: 'KITCHEN' | 'RIDER';
  assignedByUid: string;
  actorRole: string;
  actorEmail?: string;
  reason?: string;
}) {
  const { order, worker, assignmentType, assignedByUid } = params;
  const assignId = genId('asg');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', order.id, 'assignments', assignId), {
      id: assignId,
      orderId: order.id,
      branchId: order.branchId,
      assignmentType,
      workerId: worker.id,
      workerName: worker.fullName,
      status: 'ASSIGNED',
      ...(params.reason ? { reason: params.reason.slice(0, 240) } : {}),
      assignedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', order.id), {
      ...(assignmentType === 'KITCHEN'
        ? { kitchenWorkerId: worker.id }
        : { riderId: worker.id }),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'workers', worker.id), {
      activeTaskCount: worker.activeTaskCount + 1,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}/assignments/${assignId}`);
  }

  await recordAuditLog({
    actorUid: assignedByUid,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: `WORKER_ASSIGNED_${assignmentType}`,
    entityType: 'Order',
    entityId: order.id,
    branchId: order.branchId,
    details: `Assigned ${worker.fullName} (${assignmentType}) to ${order.orderNumber}`,
  });

  await broadcastRealtime(`branch:${order.branchId}`, 'assignment:created', {
    orderId: order.id,
    workerId: worker.id,
    assignmentType,
  });
}

export async function issueRefundForOrder(params: {
  order: Order;
  amount: number;
  reason: string;
  actorUid: string;
  actorRole: string;
  actorEmail?: string;
}) {
  const { order, amount, reason, actorUid } = params;
  const refundId = genId('ref');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'refunds', refundId), {
      id: refundId,
      orgId: FOODFLOW_ORG.id,
      branchId: order.branchId,
      orderId: order.id,
      amount: roundMoney(amount),
      reason: reason.slice(0, 240),
      status: 'PROCESSED',
      approvedByUid: actorUid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', order.id), {
      status: 'REFUNDED',
      paymentStatus: 'REFUNDED',
      updatedAt: serverTimestamp(),
    });
    const histId = genId('hist');
    batch.set(doc(db, 'orders', order.id, 'statusHistory', histId), {
      id: histId,
      orderId: order.id,
      customerId: order.customerId,
      fromStatus: order.status,
      toStatus: 'REFUNDED',
      changedByUid: actorUid,
      changedByRole: params.actorRole,
      reason: `Refund ${formatPKR(roundMoney(amount))}: ${reason}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `refunds/${refundId}`);
  }

  await recordAuditLog({
    actorUid,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: 'REFUND_ISSUED',
    entityType: 'Refund',
    entityId: refundId,
    branchId: order.branchId,
    details: `Refunded ${formatPKR(roundMoney(amount))} for ${order.orderNumber}: ${reason}`,
  });
}

export async function recordDailyBranchClosing(params: {
  branchId: string;
  businessDate: string;
  expectedCash: number;
  countedCash: number;
  digitalTotal: number;
  refundTotal: number;
  expensesTotal: number;
  notes?: string;
  closedByUid: string;
  actorRole: string;
  actorEmail?: string;
}) {
  const summary = calculateDailyClosing(params);
  const recId = genId('rec');
  try {
    await setDoc(doc(db, 'cashReconciliations', recId), {
      id: recId,
      orgId: FOODFLOW_ORG.id,
      branchId: params.branchId,
      businessDate: params.businessDate,
      ...summary,
      closedByUid: params.closedByUid,
      ...(params.notes ? { notes: params.notes.slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `cashReconciliations/${recId}`);
  }

  await recordAuditLog({
    actorUid: params.closedByUid,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: 'DAILY_BRANCH_CLOSING',
    entityType: 'CashReconciliation',
    entityId: recId,
    branchId: params.branchId,
    details: `Closed ${params.businessDate}: closing ${formatPKR(summary.closingBalance)}, variance ${formatPKR(summary.variance)}`,
  });

  return summary;
}

export async function createWeeklyWorkerSettlement(params: {
  worker: Worker;
  earnings: WorkerEarning[];
  advances: WorkerAdvance[];
  periodStart: string;
  periodEnd: string;
  actorUid: string;
  actorEmail?: string;
}) {
  const calc = calculateWeeklySettlement({
    workerId: params.worker.id,
    earnings: params.earnings,
    advances: params.advances,
  });

  if (calc.earningIds.length === 0 && calc.advanceIds.length === 0) {
    throw new Error('No unsettled earnings or advances found for this worker.');
  }

  const settlementId = genId('stl');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workerSettlements', settlementId), {
      id: settlementId,
      orgId: FOODFLOW_ORG.id,
      branchId: params.worker.branchId,
      workerId: params.worker.id,
      ...(params.worker.uid ? { workerUid: params.worker.uid } : {}),
      workerName: params.worker.fullName,
      periodStart: params.periodStart,
      periodEnd: params.periodEnd,
      grossEarnings: calc.grossEarnings,
      totalAdvances: calc.totalAdvances,
      netPayable: calc.netPayable,
      status: 'APPROVED',
      approvedByUid: params.actorUid,
      createdAt: serverTimestamp(),
    });

    for (const eid of calc.earningIds) {
      batch.update(doc(db, 'workerEarnings', eid), {
        settled: true,
        settlementId,
      });
    }
    for (const aid of calc.advanceIds) {
      batch.update(doc(db, 'workerAdvances', aid), {
        settled: true,
        settlementId,
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workerSettlements/${settlementId}`);
  }

  await recordAuditLog({
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
    actorRole: 'super_admin',
    action: 'SETTLEMENT_APPROVED',
    entityType: 'WorkerSettlement',
    entityId: settlementId,
    branchId: params.worker.branchId,
    details: `Approved weekly settlement for ${params.worker.fullName}: net ${formatPKR(calc.netPayable)}`,
  });

  return settlementId;
}

export async function markSettlementPaid(params: {
  settlementId: string;
  paidRef: string;
  actorUid: string;
  actorEmail?: string;
  branchId: string;
  workerName?: string;
}) {
  try {
    await updateDoc(doc(db, 'workerSettlements', params.settlementId), {
      status: 'PAID',
      paidRef: params.paidRef.slice(0, 128),
      approvedByUid: params.actorUid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workerSettlements/${params.settlementId}`);
  }

  await recordAuditLog({
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
    actorRole: 'super_admin',
    action: 'SETTLEMENT_PAID',
    entityType: 'WorkerSettlement',
    entityId: params.settlementId,
    branchId: params.branchId,
    details: `Paid ${params.workerName || params.settlementId} via ref ${params.paidRef}`,
  });
}

export async function recordInventoryMovement(params: {
  inventoryItem: BranchInventoryItem;
  type:
    | 'PURCHASE_RECEIPT'
    | 'TRANSFER_IN'
    | 'TRANSFER_OUT'
    | 'WASTAGE'
    | 'RECONCILIATION_ADJ';
  quantityDelta: number;
  notes: string;
  actorUid: string;
  actorRole: string;
  actorEmail?: string;
}) {
  const { inventoryItem, type, quantityDelta, notes, actorUid } = params;
  const nextQty = Math.max(0, roundMoney(inventoryItem.quantityOnHand + quantityDelta));
  const txId = genId('invtx');

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'branchInventory', inventoryItem.id), {
      quantityOnHand: nextQty,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'inventoryTransactions', txId), {
      id: txId,
      orgId: FOODFLOW_ORG.id,
      branchId: inventoryItem.branchId,
      ingredientId: inventoryItem.ingredientId,
      type,
      quantityDelta: roundMoney(quantityDelta),
      notes: notes.slice(0, 240),
      actorUid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `branchInventory/${inventoryItem.id}`);
  }

  await recordAuditLog({
    actorUid,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: `INVENTORY_${type}`,
    entityType: 'BranchInventory',
    entityId: inventoryItem.id,
    branchId: inventoryItem.branchId,
    details: `${inventoryItem.ingredientName || inventoryItem.ingredientId}: ${quantityDelta > 0 ? '+' : ''}${quantityDelta} (${notes})`,
  });
}
