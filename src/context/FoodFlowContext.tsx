import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db } from '../lib/firebase.ts';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors.ts';
import { useAuth } from './AuthContext.tsx';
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
} from '../modules/catalog/seedData.ts';
import {
  assignWorkerToOrder,
  broadcastRealtime,
  createNotification,
  createWeeklyWorkerSettlement,
  issueRefundForOrder,
  markSettlementPaid,
  placeVerifiedOrder,
  recordAuditLog,
  recordDailyBranchClosing,
  recordInventoryMovement,
  resetToAlibabaPakistanCatalog,
  seedInitialWorkspaceIfEmpty,
  transitionOrderStatus,
  verifyOrderWalletPayment,
} from '../modules/core/firestoreService.ts';
import { formatPKR, roundMoney } from '../modules/core/businessLogic.ts';
import type {
  AuditLog,
  Branch,
  BranchExpense,
  BranchInventoryItem,
  CartItem,
  CashReconciliation,
  Coupon,
  Ingredient,
  InventoryTransaction,
  MenuCategory,
  NotificationItem,
  Order,
  OrderStatus,
  OrderType,
  Organization,
  PaymentMethod,
  PaymentRecord,
  Product,
  ProductAddon,
  ProductVariant,
  Recipe,
  RefundRecord,
  Supplier,
  UserRole,
  Worker,
  WorkerAdvance,
  WorkerEarning,
  WorkerSettlement,
  WorkerShift,
} from '../types/foodflow.ts';

export type PortalView = 'customer' | 'admin' | 'branch' | 'kds' | 'worker';

export interface CustomerUserRecord {
  uid: string;
  displayName: string;
  role: UserRole;
  orgId: string;
  branchId?: string;
}

interface FoodFlowContextValue {
  activePortal: PortalView;
  setActivePortal: (portal: PortalView) => void;
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  selectedBranch: Branch;
  orderType: OrderType;
  setOrderType: (t: OrderType) => void;
  mapsApiKey: string;
  wsConnected: boolean;
  lastRealtimePulse: string | null;
  realtimeNotice: string | null;

  organization: Organization;
  branches: Branch[];
  categories: MenuCategory[];
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  workers: Worker[];
  workerShifts: WorkerShift[];
  payments: PaymentRecord[];
  refunds: RefundRecord[];
  workerEarnings: WorkerEarning[];
  workerAdvances: WorkerAdvance[];
  workerSettlements: WorkerSettlement[];
  cashReconciliations: CashReconciliation[];
  branchExpenses: BranchExpense[];
  ingredients: Ingredient[];
  suppliers: Supplier[];
  recipes: Recipe[];
  branchInventory: BranchInventoryItem[];
  inventoryTransactions: InventoryTransaction[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  usersDirectory: CustomerUserRecord[];

  cart: CartItem[];
  cartSubtotal: number;
  cartCount: number;
  addToCart: (params: {
    product: Product;
    variant?: ProductVariant;
    addons: ProductAddon[];
    quantity: number;
    specialInstructions?: string;
  }) => void;
  updateCartQty: (cartKey: string, delta: number) => void;
  removeFromCart: (cartKey: string) => void;
  clearCart: () => void;
  reorderFromOrder: (order: Order) => void;

  // Operations & Mutations
  placeOrder: (params: {
    customerName: string;
    customerPhone: string;
    paymentMethod: PaymentMethod;
    paymentReference?: string;
    paymentSenderPhone?: string;
    deliveryAddress?: string;
    deliveryLat?: number;
    deliveryLng?: number;
    couponCode?: string;
    specialInstructions?: string;
    idempotencyKey: string;
  }) => Promise<{ orderId: string; orderNumber: string }>;
  verifyWalletPayment: (order: Order, approved: boolean) => Promise<void>;
  changeOrderStatus: (params: {
    order: Order;
    toStatus: OrderStatus;
    reason?: string;
    codCollected?: number;
    codDeposited?: boolean;
  }) => Promise<void>;
  toggleOrderItemComplete: (order: Order, itemIndex: number) => Promise<void>;
  assignOrderWorker: (params: {
    order: Order;
    worker: Worker;
    assignmentType: 'KITCHEN' | 'RIDER';
    reason?: string;
  }) => Promise<void>;
  reportOrderDelay: (order: Order, delayReason: string) => Promise<void>;
  processRefund: (order: Order, amount: number, reason: string) => Promise<void>;
  closeBranchDay: (params: {
    branchId: string;
    businessDate: string;
    expectedCash: number;
    countedCash: number;
    digitalTotal: number;
    refundTotal: number;
    expensesTotal: number;
    notes?: string;
  }) => Promise<void>;
  approveWeeklySettlement: (worker: Worker, periodStart: string, periodEnd: string) => Promise<string>;
  paySettlement: (settlement: WorkerSettlement, paidRef: string) => Promise<void>;
  adjustInventory: (params: {
    inventoryItem: BranchInventoryItem;
    type: 'PURCHASE_RECEIPT' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'WASTAGE' | 'RECONCILIATION_ADJ';
    quantityDelta: number;
    notes: string;
  }) => Promise<void>;
  saveBranch: (branch: Branch, isNew?: boolean) => Promise<void>;
  saveProduct: (product: Product, isNew?: boolean) => Promise<void>;
  saveCategory: (category: MenuCategory, isNew?: boolean) => Promise<void>;
  saveCoupon: (coupon: Coupon, isNew?: boolean) => Promise<void>;
  saveWorker: (worker: Worker, isNew?: boolean) => Promise<void>;
  saveSupplier: (supplier: Supplier, isNew?: boolean) => Promise<void>;
  recordExpense: (params: { branchId: string; category: string; description: string; amount: number }) => Promise<void>;
  recordWorkerShiftAction: (worker: Worker, action: 'CLOCK_IN' | 'CLOCK_OUT') => Promise<void>;
  updateUserRole: (uid: string, nextRole: UserRole, branchId?: string) => Promise<void>;
  recordAdvance: (params: { worker: Worker; amount: number; reason: string; type: 'ADVANCE' | 'APPROVED_DEDUCTION' }) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  sendBroadcastNotification: (params: { title: string; body: string; branchId?: string }) => Promise<void>;
  updateOrganizationSettings: (org: Organization) => Promise<void>;
  resetCatalogToAlibaba: () => Promise<void>;
}

const FoodFlowContext = createContext<FoodFlowContextValue | null>(null);

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const FoodFlowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, role, assignedBranchId, getIdToken } = useAuth();
  const isBootAdmin = Boolean(user && user.email === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified);

  const [activePortal, setActivePortal] = useState<PortalView>('customer');
  const [selectedBranchId, setSelectedBranchId] = useState<string>(SEED_BRANCHES[0].id);
  const [orderType, setOrderType] = useState<OrderType>('DELIVERY');
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [wsConnected, setWsConnected] = useState(false);
  const [lastRealtimePulse, setLastRealtimePulse] = useState<string | null>(null);
  const [realtimeNotice, setRealtimeNotice] = useState<string | null>(null);

  const [organization, setOrganization] = useState<Organization>(FOODFLOW_ORG);
  const [branches, setBranches] = useState<Branch[]>(SEED_BRANCHES);
  const [categories, setCategories] = useState<MenuCategory[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [coupons, setCoupons] = useState<Coupon[]>(SEED_COUPONS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [workers, setWorkers] = useState<Worker[]>(SEED_WORKERS);
  const [workerShifts, setWorkerShifts] = useState<WorkerShift[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [workerEarnings, setWorkerEarnings] = useState<WorkerEarning[]>([]);
  const [workerAdvances, setWorkerAdvances] = useState<WorkerAdvance[]>([]);
  const [workerSettlements, setWorkerSettlements] = useState<WorkerSettlement[]>([]);
  const [cashReconciliations, setCashReconciliations] = useState<CashReconciliation[]>([]);
  const [branchExpenses, setBranchExpenses] = useState<BranchExpense[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>(SEED_INGREDIENTS);
  const [suppliers, setSuppliers] = useState<Supplier[]>(SEED_SUPPLIERS);
  const [recipes, setRecipes] = useState<Recipe[]>(SEED_RECIPES);
  const [branchInventory, setBranchInventory] = useState<BranchInventoryItem[]>([]);
  const [inventoryTransactions, setInventoryTransactions] = useState<InventoryTransaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [usersDirectory, setUsersDirectory] = useState<CustomerUserRecord[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('alibaba_samosa_cart_v1');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('alibaba_samosa_cart_v1', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Safe non-crashing async listener diagnostic reporter (never throws inside onSnapshot callbacks)
  const reportSnapshotError = useCallback((err: unknown, path: string) => {
    const message = err instanceof Error ? err.message : String(err);
    const diag = {
      error: message,
      operationType: OperationType.LIST,
      path,
      uid: auth.currentUser?.uid || null,
    };
    console.warn('Firestore snapshot notice:', JSON.stringify(diag));
    setRealtimeNotice(`Live sync note (${path}): ${message}`);
  }, []);

  // Fetch public runtime config (Maps key if injected on server)
  useEffect(() => {
    fetch('/api/public-config')
      .then((r) => r.json())
      .then((d) => {
        if (d.mapsApiKey && !mapsApiKey) {
          setMapsApiKey(d.mapsApiKey);
        }
      })
      .catch(() => {});
  }, [mapsApiKey]);

  // Keep selectedBranchId anchored to an active branch when catalog updates
  useEffect(() => {
    if (role !== 'super_admin' && assignedBranchId) {
      setSelectedBranchId(assignedBranchId);
      return;
    }
    if (branches.length > 0 && !branches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(branches[0].id);
    }
  }, [role, assignedBranchId, branches, selectedBranchId]);

  // WebSocket Realtime Client with bounded retries (falls back cleanly to Firestore onSnapshot on Vercel serverless)
  const wsRef = useRef<WebSocket | null>(null);
  useEffect(() => {
    let closedByCleanup = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let failedAttempts = 0;

    const connect = () => {
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          failedAttempts = 0;
          setWsConnected(true);
          ws.send(JSON.stringify({ type: 'subscribe', room: `branch:${selectedBranchId}` }));
        };

        ws.onmessage = (evt) => {
          try {
            const data = JSON.parse(String(evt.data));
            if (data.event) {
              setLastRealtimePulse(`${data.event} · ${new Date().toLocaleTimeString()}`);
            }
          } catch {
            // ignore
          }
        };

        ws.onerror = () => {
          // Handled via onclose retry bound
        };

        ws.onclose = () => {
          setWsConnected(false);
          failedAttempts += 1;
          // Stop hammering /ws when running on serverless hosts (e.g. Vercel) where Firestore onSnapshot provides realtime
          if (!closedByCleanup && failedAttempts <= 2) {
            retryTimer = setTimeout(connect, 4000);
          }
        };
      } catch {
        setWsConnected(false);
      }
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (retryTimer) clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, [selectedBranchId]);

  // Seed / migrate workspace cleanly to single-branch Alibaba Samosa Center when Super Admin logs in
  useEffect(() => {
    if (authReady && isBootAdmin && user?.email) {
      void seedInitialWorkspaceIfEmpty(user.uid, user.email);
    }
  }, [authReady, isBootAdmin, user]);

  // Public Catalog Subscriptions (always active for storefront browsing without login)
  useEffect(() => {
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'organizations'),
        (snap) => {
          if (!snap.empty) {
            const raw = snap.docs[0].data() as Organization;
            // Ensure Pakistani wallet defaults appear cleanly if older org record didn't have them yet
            setOrganization({ ...FOODFLOW_ORG, ...raw });
          }
        },
        (err) => reportSnapshotError(err, 'organizations')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'branches'),
        (snap) => {
          if (!snap.empty) {
            setBranches(snap.docs.map((d) => d.data() as Branch));
          } else {
            setBranches(SEED_BRANCHES);
          }
        },
        (err) => reportSnapshotError(err, 'branches')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'menuCategories'),
        (snap) => {
          if (!snap.empty) {
            const list = snap.docs.map((d) => d.data() as MenuCategory);
            list.sort((a, b) => a.sortOrder - b.sortOrder);
            setCategories(list);
          }
        },
        (err) => reportSnapshotError(err, 'menuCategories')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'products'),
        (snap) => {
          if (!snap.empty) {
            setProducts(snap.docs.map((d) => d.data() as Product));
          }
        },
        (err) => reportSnapshotError(err, 'products')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'coupons'),
        (snap) => {
          if (!snap.empty) {
            setCoupons(snap.docs.map((d) => d.data() as Coupon));
          }
        },
        (err) => reportSnapshotError(err, 'coupons')
      )
    );

    return () => unsubs.forEach((u) => u());
  }, [reportSnapshotError]);

  // Authenticated & Role-Scoped Firestore Subscriptions
  useEffect(() => {
    if (!authReady || !user) {
      setOrders([]);
      setPayments([]);
      setNotifications([]);
      return;
    }

    const unsubs: (() => void)[] = [];

    if (isBootAdmin) {
      const bindAll = <T,>(
        colName: string,
        setter: React.Dispatch<React.SetStateAction<T[]>>,
        fallback?: T[]
      ) => {
        unsubs.push(
          onSnapshot(
            collection(db, colName),
            (snap) => {
              if (!snap.empty) {
                setter(snap.docs.map((d) => d.data() as T));
              } else if (fallback) {
                setter(fallback);
              } else {
                setter([]);
              }
            },
            (err) => reportSnapshotError(err, colName)
          )
        );
      };

      bindAll<Order>('orders', setOrders);
      bindAll<Worker>('workers', setWorkers, SEED_WORKERS);
      bindAll<WorkerShift>('workerShifts', setWorkerShifts);
      bindAll<PaymentRecord>('payments', setPayments);
      bindAll<RefundRecord>('refunds', setRefunds);
      bindAll<WorkerEarning>('workerEarnings', setWorkerEarnings);
      bindAll<WorkerAdvance>('workerAdvances', setWorkerAdvances);
      bindAll<WorkerSettlement>('workerSettlements', setWorkerSettlements);
      bindAll<CashReconciliation>('cashReconciliations', setCashReconciliations);
      bindAll<BranchExpense>('branchExpenses', setBranchExpenses);
      bindAll<Ingredient>('ingredients', setIngredients, SEED_INGREDIENTS);
      bindAll<Supplier>('suppliers', setSuppliers, SEED_SUPPLIERS);
      bindAll<Recipe>('recipes', setRecipes, SEED_RECIPES);
      bindAll<BranchInventoryItem>('branchInventory', setBranchInventory);
      bindAll<InventoryTransaction>('inventoryTransactions', setInventoryTransactions);
      bindAll<AuditLog>('auditLogs', setAuditLogs);
      bindAll<NotificationItem>('notifications', setNotifications);
      bindAll<CustomerUserRecord>('users', setUsersDirectory);
    } else {
      // Strictly scoped queries matching firestore.rules allow list rules
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), where('customerId', '==', user.uid)),
          (snap) => setOrders(snap.docs.map((d) => d.data() as Order)),
          (err) => reportSnapshotError(err, 'orders')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'payments'), where('customerId', '==', user.uid)),
          (snap) => setPayments(snap.docs.map((d) => d.data() as PaymentRecord)),
          (err) => reportSnapshotError(err, 'payments')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'notifications'), where('targetUid', '==', user.uid)),
          (snap) => setNotifications(snap.docs.map((d) => d.data() as NotificationItem)),
          (err) => reportSnapshotError(err, 'notifications')
        )
      );

      if (role !== 'customer') {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'workers'), where('uid', '==', user.uid)),
            (snap) => {
              if (!snap.empty) setWorkers(snap.docs.map((d) => d.data() as Worker));
            },
            (err) => reportSnapshotError(err, 'workers')
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, 'workerShifts'), where('workerUid', '==', user.uid)),
            (snap) => setWorkerShifts(snap.docs.map((d) => d.data() as WorkerShift)),
            (err) => reportSnapshotError(err, 'workerShifts')
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, 'workerEarnings'), where('workerUid', '==', user.uid)),
            (snap) => setWorkerEarnings(snap.docs.map((d) => d.data() as WorkerEarning)),
            (err) => reportSnapshotError(err, 'workerEarnings')
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, 'workerAdvances'), where('workerUid', '==', user.uid)),
            (snap) => setWorkerAdvances(snap.docs.map((d) => d.data() as WorkerAdvance)),
            (err) => reportSnapshotError(err, 'workerAdvances')
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, 'workerSettlements'), where('workerUid', '==', user.uid)),
            (snap) => setWorkerSettlements(snap.docs.map((d) => d.data() as WorkerSettlement)),
            (err) => reportSnapshotError(err, 'workerSettlements')
          )
        );
      }
    }

    return () => unsubs.forEach((u) => u());
  }, [authReady, user, isBootAdmin, role, reportSnapshotError]);

  // Sync authoritative server catalog whenever Super Admin updates branches/products/coupons
  const syncServerCatalog = useCallback(
    async (nextBranches: Branch[], nextProducts: Product[], nextCoupons: Coupon[]) => {
      if (!isBootAdmin) return;
      try {
        const token = await getIdToken();
        if (!token) return;
        await fetch('/api/catalog/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            branches: nextBranches,
            products: nextProducts,
            coupons: nextCoupons,
          }),
        });
      } catch {
        // Non-blocking
      }
    },
    [isBootAdmin, getIdToken]
  );

  useEffect(() => {
    if (isBootAdmin) {
      void syncServerCatalog(branches, products, coupons);
    }
  }, [isBootAdmin, branches, products, coupons, syncServerCatalog]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || branches[0] || SEED_BRANCHES[0],
    [branches, selectedBranchId]
  );

  const cartSubtotal = useMemo(() => {
    return roundMoney(
      cart.reduce((sum, item) => {
        const unit =
          item.product.basePrice +
          (item.variant?.priceDelta || 0) +
          item.addons.reduce((a, b) => a + b.price, 0);
        return sum + unit * item.quantity;
      }, 0)
    );
  }, [cart]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const addToCart = useCallback(
    (params: {
      product: Product;
      variant?: ProductVariant;
      addons: ProductAddon[];
      quantity: number;
      specialInstructions?: string;
    }) => {
      const addonKey = params.addons
        .map((a) => a.id)
        .sort()
        .join(',');
      const cartKey = `${params.product.id}::${params.variant?.id || 'base'}::${addonKey}::${
        params.specialInstructions || ''
      }`;
      setCart((prev) => {
        const existing = prev.find((i) => i.cartKey === cartKey);
        if (existing) {
          return prev.map((i) =>
            i.cartKey === cartKey ? { ...i, quantity: i.quantity + params.quantity } : i
          );
        }
        return [
          ...prev,
          {
            cartKey,
            product: params.product,
            variant: params.variant,
            addons: params.addons,
            quantity: params.quantity,
            specialInstructions: params.specialInstructions,
          },
        ];
      });
    },
    []
  );

  const updateCartQty = useCallback((cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((cartKey: string) => {
    setCart((prev) => prev.filter((i) => i.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const reorderFromOrder = useCallback(
    (order: Order) => {
      const rebuilt: CartItem[] = [];
      for (const line of order.items) {
        const prod = products.find((p) => p.id === line.productId && p.isAvailable);
        if (!prod) continue;
        const variant = line.variantId
          ? prod.variants?.find((v) => v.id === line.variantId)
          : undefined;
        const addons = (line.addonIds || [])
          .map((aid) => prod.addons?.find((a) => a.id === aid))
          .filter((a): a is ProductAddon => Boolean(a));
        const addonKey = addons
          .map((a) => a.id)
          .sort()
          .join(',');
        rebuilt.push({
          cartKey: `${prod.id}::${variant?.id || 'base'}::${addonKey}::${line.specialInstructions || ''}`,
          product: prod,
          variant,
          addons,
          quantity: line.quantity,
          specialInstructions: line.specialInstructions,
        });
      }
      setSelectedBranchId(order.branchId);
      setOrderType(order.orderType);
      setCart(rebuilt);
    },
    [products]
  );

  const placeOrder = useCallback(
    async (params: {
      customerName: string;
      customerPhone: string;
      paymentMethod: PaymentMethod;
      paymentReference?: string;
      paymentSenderPhone?: string;
      deliveryAddress?: string;
      deliveryLat?: number;
      deliveryLng?: number;
      couponCode?: string;
      specialInstructions?: string;
      idempotencyKey: string;
    }) => {
      if (!user) throw new Error('Please sign in to place your order.');
      const res = await placeVerifiedOrder({
        branch: selectedBranch,
        customerId: user.uid,
        customerName: params.customerName,
        customerPhone: params.customerPhone,
        orderType,
        items: cart.map((c) => ({
          productId: c.product.id,
          variantId: c.variant?.id,
          addonIds: c.addons.map((a) => a.id),
          quantity: c.quantity,
          specialInstructions: c.specialInstructions,
        })),
        paymentMethod: params.paymentMethod,
        paymentReference: params.paymentReference,
        paymentSenderPhone: params.paymentSenderPhone,
        deliveryAddress: params.deliveryAddress,
        deliveryLat: params.deliveryLat,
        deliveryLng: params.deliveryLng,
        couponCode: params.couponCode,
        specialInstructions: params.specialInstructions,
        idempotencyKey: params.idempotencyKey,
      });
      setCart([]);
      return res;
    },
    [user, selectedBranch, orderType, cart]
  );

  const verifyWalletPayment = useCallback(
    async (order: Order, approved: boolean) => {
      if (!user) throw new Error('Sign in required.');
      await verifyOrderWalletPayment({
        order,
        approved,
        actorUid: user.uid,
        actorRole: role,
        actorEmail: user.email || undefined,
      });
    },
    [user, role]
  );

  const changeOrderStatus = useCallback(
    async (params: {
      order: Order;
      toStatus: OrderStatus;
      reason?: string;
      codCollected?: number;
      codDeposited?: boolean;
    }) => {
      if (!user) throw new Error('Sign in required.');
      await transitionOrderStatus({
        order: params.order,
        toStatus: params.toStatus,
        actorUid: user.uid,
        actorRole: role,
        actorEmail: user.email || undefined,
        reason: params.reason,
        recipes,
        inventory: branchInventory,
        workers,
        codCollected: params.codCollected,
        codDeposited: params.codDeposited,
      });
    },
    [user, role, recipes, branchInventory, workers]
  );

  const toggleOrderItemComplete = useCallback(
    async (order: Order, itemIndex: number) => {
      if (!user) return;
      const nextItems = order.items.map((item, idx) =>
        idx === itemIndex ? { ...item, completed: !item.completed } : item
      );
      try {
        await updateDoc(doc(db, 'orders', order.id), {
          items: nextItems,
          updatedAt: serverTimestamp(),
        });
        await broadcastRealtime(`branch:${order.branchId}`, 'kds:item_toggled', {
          orderId: order.id,
          itemIndex,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    },
    [user]
  );

  const assignOrderWorker = useCallback(
    async (params: {
      order: Order;
      worker: Worker;
      assignmentType: 'KITCHEN' | 'RIDER';
      reason?: string;
    }) => {
      if (!user) throw new Error('Sign in required.');
      await assignWorkerToOrder({
        order: params.order,
        worker: params.worker,
        assignmentType: params.assignmentType,
        assignedByUid: user.uid,
        actorRole: role,
        actorEmail: user.email || undefined,
        reason: params.reason,
      });
    },
    [user, role]
  );

  const reportOrderDelay = useCallback(
    async (order: Order, delayReason: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'orders', order.id), {
          delayReason: delayReason.slice(0, 240),
          priority: 'HIGH',
          updatedAt: serverTimestamp(),
        });
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: 'ORDER_DELAY_REPORTED',
          entityType: 'Order',
          entityId: order.id,
          branchId: order.branchId,
          details: `${order.orderNumber} flagged delayed: ${delayReason}`,
        });
        await broadcastRealtime(`branch:${order.branchId}`, 'kds:delay_reported', {
          orderId: order.id,
          delayReason,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    },
    [user, role]
  );

  const processRefund = useCallback(
    async (order: Order, amount: number, reason: string) => {
      if (!user) throw new Error('Sign in required.');
      await issueRefundForOrder({
        order,
        amount,
        reason,
        actorUid: user.uid,
        actorRole: role,
        actorEmail: user.email || undefined,
      });
    },
    [user, role]
  );

  const closeBranchDay = useCallback(
    async (params: {
      branchId: string;
      businessDate: string;
      expectedCash: number;
      countedCash: number;
      digitalTotal: number;
      refundTotal: number;
      expensesTotal: number;
      notes?: string;
    }) => {
      if (!user) throw new Error('Sign in required.');
      await recordDailyBranchClosing({
        ...params,
        closedByUid: user.uid,
        actorRole: role,
        actorEmail: user.email || undefined,
      });
    },
    [user, role]
  );

  const approveWeeklySettlement = useCallback(
    async (worker: Worker, periodStart: string, periodEnd: string) => {
      if (!user) throw new Error('Sign in required.');
      return await createWeeklyWorkerSettlement({
        worker,
        earnings: workerEarnings,
        advances: workerAdvances,
        periodStart,
        periodEnd,
        actorUid: user.uid,
        actorEmail: user.email || undefined,
      });
    },
    [user, workerEarnings, workerAdvances]
  );

  const paySettlement = useCallback(
    async (settlement: WorkerSettlement, paidRef: string) => {
      if (!user) throw new Error('Sign in required.');
      await markSettlementPaid({
        settlementId: settlement.id,
        paidRef,
        actorUid: user.uid,
        actorEmail: user.email || undefined,
        branchId: settlement.branchId,
        workerName: settlement.workerName,
      });
    },
    [user]
  );

  const adjustInventory = useCallback(
    async (params: {
      inventoryItem: BranchInventoryItem;
      type: 'PURCHASE_RECEIPT' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'WASTAGE' | 'RECONCILIATION_ADJ';
      quantityDelta: number;
      notes: string;
    }) => {
      if (!user) throw new Error('Sign in required.');
      await recordInventoryMovement({
        ...params,
        actorUid: user.uid,
        actorRole: role,
        actorEmail: user.email || undefined,
      });
    },
    [user, role]
  );

  const saveBranch = useCallback(
    async (branch: Branch, isNew = false) => {
      if (!user) return;
      try {
        if (isNew) {
          await setDoc(doc(db, 'branches', branch.id), {
            ...branch,
            createdAt: serverTimestamp(),
          });
        } else {
          await updateDoc(doc(db, 'branches', branch.id), {
            name: branch.name,
            code: branch.code,
            address: branch.address,
            phone: branch.phone || '',
            lat: branch.lat,
            lng: branch.lng,
            deliveryRadiusKm: branch.deliveryRadiusKm,
            baseDeliveryFee: branch.baseDeliveryFee,
            perKmDeliveryFee: branch.perKmDeliveryFee,
            freeDeliveryThreshold: branch.freeDeliveryThreshold,
            taxRate: branch.taxRate,
            isActive: branch.isActive,
            openHours: branch.openHours || '',
          });
        }
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: isNew ? 'BRANCH_CREATED' : 'BRANCH_UPDATED',
          entityType: 'Branch',
          entityId: branch.id,
          branchId: branch.id,
          details: `${branch.name} (${branch.code})`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `branches/${branch.id}`);
      }
    },
    [user, role]
  );

  const saveProduct = useCallback(
    async (product: Product, isNew = false) => {
      if (!user) return;
      try {
        const payload = {
          id: product.id,
          orgId: FOODFLOW_ORG.id,
          categoryId: product.categoryId,
          name: product.name,
          description: product.description || '',
          basePrice: roundMoney(product.basePrice),
          prepTimeMinutes: Math.max(1, Math.round(product.prepTimeMinutes)),
          imageUrl: product.imageUrl || '/src/assets/images/alibaba_samosa_box_1795892316918.jpg',
          dietaryTag: product.dietaryTag || 'House Special',
          isAvailable: product.isAvailable,
          isFeatured: Boolean(product.isFeatured),
          variants: product.variants || [],
          addons: product.addons || [],
          updatedAt: serverTimestamp(),
        };
        if (isNew) {
          await setDoc(doc(db, 'products', product.id), payload);
        } else {
          await updateDoc(doc(db, 'products', product.id), payload);
        }
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: isNew ? 'PRODUCT_CREATED' : 'PRODUCT_UPDATED',
          entityType: 'Product',
          entityId: product.id,
          details: `${product.name} (${formatPKR(product.basePrice)})`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${product.id}`);
      }
    },
    [user, role]
  );

  const saveCategory = useCallback(
    async (category: MenuCategory, isNew = false) => {
      if (!user) return;
      try {
        if (isNew) {
          await setDoc(doc(db, 'menuCategories', category.id), category);
        } else {
          await updateDoc(doc(db, 'menuCategories', category.id), {
            name: category.name,
            slug: category.slug,
            sortOrder: category.sortOrder,
            isActive: category.isActive,
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `menuCategories/${category.id}`);
      }
    },
    [user]
  );

  const saveCoupon = useCallback(
    async (coupon: Coupon, isNew = false) => {
      if (!user) return;
      try {
        const clean: Coupon = {
          id: coupon.id,
          orgId: FOODFLOW_ORG.id,
          code: coupon.code.toUpperCase().trim(),
          title: coupon.title || '',
          discountType: coupon.discountType,
          discountValue: Number(coupon.discountValue),
          minOrderAmount: Number(coupon.minOrderAmount),
          ...(typeof coupon.maxDiscount === 'number' ? { maxDiscount: coupon.maxDiscount } : {}),
          isActive: coupon.isActive,
        };
        await setDoc(doc(db, 'coupons', clean.id), clean);
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: isNew ? 'COUPON_CREATED' : 'COUPON_UPDATED',
          entityType: 'Coupon',
          entityId: clean.id,
          details: `${clean.code} (${clean.discountType} ${clean.discountValue})`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `coupons/${coupon.id}`);
      }
    },
    [user, role]
  );

  const saveWorker = useCallback(
    async (worker: Worker, isNew = false) => {
      if (!user) return;
      try {
        await setDoc(doc(db, 'workers', worker.id), worker);
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: isNew ? 'WORKER_ADDED' : 'WORKER_UPDATED',
          entityType: 'Worker',
          entityId: worker.id,
          branchId: worker.branchId,
          details: `${worker.fullName} (${worker.role})`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `workers/${worker.id}`);
      }
    },
    [user, role]
  );

  const saveSupplier = useCallback(
    async (supplier: Supplier, isNew = false) => {
      if (!user) return;
      try {
        await setDoc(doc(db, 'suppliers', supplier.id), supplier);
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: isNew ? 'SUPPLIER_ADDED' : 'SUPPLIER_UPDATED',
          entityType: 'Supplier',
          entityId: supplier.id,
          details: supplier.name,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `suppliers/${supplier.id}`);
      }
    },
    [user, role]
  );

  const recordExpense = useCallback(
    async (params: { branchId: string; category: string; description: string; amount: number }) => {
      if (!user) return;
      const expId = genId('exp');
      try {
        await setDoc(doc(db, 'branchExpenses', expId), {
          id: expId,
          orgId: FOODFLOW_ORG.id,
          branchId: params.branchId,
          category: params.category.slice(0, 80),
          description: params.description.slice(0, 240),
          amount: roundMoney(params.amount),
          recordedByUid: user.uid,
          createdAt: serverTimestamp(),
        });
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: 'BRANCH_EXPENSE_RECORDED',
          entityType: 'BranchExpense',
          entityId: expId,
          branchId: params.branchId,
          details: `${params.category}: ${formatPKR(roundMoney(params.amount))}`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `branchExpenses/${expId}`);
      }
    },
    [user, role]
  );

  const recordWorkerShiftAction = useCallback(
    async (worker: Worker, action: 'CLOCK_IN' | 'CLOCK_OUT') => {
      if (!user) return;
      const today = new Date().toISOString().slice(0, 10);
      const shiftId = `shf-${worker.id}-${today}`;
      try {
        const batch = writeBatch(db);
        if (action === 'CLOCK_IN') {
          batch.set(doc(db, 'workerShifts', shiftId), {
            id: shiftId,
            orgId: FOODFLOW_ORG.id,
            branchId: worker.branchId,
            workerId: worker.id,
            ...(worker.uid ? { workerUid: worker.uid } : {}),
            shiftDate: today,
            startTime: new Date().toTimeString().slice(0, 5),
            status: 'CLOCKED_IN',
            clockInAt: serverTimestamp(),
          });
          batch.update(doc(db, 'workers', worker.id), { isAvailable: true });
        } else {
          batch.set(
            doc(db, 'workerShifts', shiftId),
            {
              id: shiftId,
              orgId: FOODFLOW_ORG.id,
              branchId: worker.branchId,
              workerId: worker.id,
              ...(worker.uid ? { workerUid: worker.uid } : {}),
              shiftDate: today,
              endTime: new Date().toTimeString().slice(0, 5),
              status: 'COMPLETED',
              clockOutAt: serverTimestamp(),
            },
            { merge: true }
          );
          batch.update(doc(db, 'workers', worker.id), { isAvailable: false });
          const ernId = genId('ern');
          batch.set(doc(db, 'workerEarnings', ernId), {
            id: ernId,
            orgId: FOODFLOW_ORG.id,
            branchId: worker.branchId,
            workerId: worker.id,
            ...(worker.uid ? { workerUid: worker.uid } : {}),
            type: 'SHIFT_WAGE',
            amount: worker.baseShiftRate,
            description: `Completed shift on ${today}`,
            settled: false,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `workerShifts/${shiftId}`);
      }
    },
    [user]
  );

  const updateUserRole = useCallback(
    async (uid: string, nextRole: UserRole, branchId?: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'users', uid), {
          role: nextRole,
          ...(branchId ? { branchId } : {}),
          updatedAt: serverTimestamp(),
        });
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: 'USER_ROLE_UPDATED',
          entityType: 'User',
          entityId: uid,
          branchId,
          details: `Assigned role ${nextRole}${branchId ? ` @ ${branchId}` : ''}`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [user, role]
  );

  const recordAdvance = useCallback(
    async (params: {
      worker: Worker;
      amount: number;
      reason: string;
      type: 'ADVANCE' | 'APPROVED_DEDUCTION';
    }) => {
      if (!user) return;
      const advId = genId('adv');
      try {
        await setDoc(doc(db, 'workerAdvances', advId), {
          id: advId,
          orgId: FOODFLOW_ORG.id,
          branchId: params.worker.branchId,
          workerId: params.worker.id,
          ...(params.worker.uid ? { workerUid: params.worker.uid } : {}),
          type: params.type,
          amount: roundMoney(params.amount),
          reason: params.reason.slice(0, 200),
          approvedByUid: user.uid,
          settled: false,
          createdAt: serverTimestamp(),
        });
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: `WORKER_${params.type}_RECORDED`,
          entityType: 'WorkerAdvance',
          entityId: advId,
          branchId: params.worker.branchId,
          details: `${params.worker.fullName}: ${formatPKR(roundMoney(params.amount))} (${params.reason})`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `workerAdvances/${advId}`);
      }
    },
    [user, role]
  );

  const markNotificationRead = useCallback(async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
    }
  }, []);

  const sendBroadcastNotification = useCallback(
    async (params: { title: string; body: string; branchId?: string }) => {
      await createNotification({
        title: params.title,
        body: params.body,
        branchId: params.branchId,
        targetUid: user?.uid,
        type: 'ANNOUNCEMENT',
      });
    },
    [user]
  );

  const updateOrganizationSettings = useCallback(
    async (org: Organization) => {
      if (!user) return;
      try {
        await setDoc(doc(db, 'organizations', org.id), {
          ...org,
          updatedAt: serverTimestamp(),
        });
        await recordAuditLog({
          actorUid: user.uid,
          actorEmail: user.email || undefined,
          actorRole: role,
          action: 'ORG_SETTINGS_UPDATED',
          entityType: 'Organization',
          entityId: org.id,
          details: `Updated org ${org.name} (tax ${(org.defaultTaxRate * 100).toFixed(2)}%, EasyPaisa ${org.easypaisaNumber || 'unset'}, JazzCash ${org.jazzcashNumber || 'unset'})`,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `organizations/${org.id}`);
      }
    },
    [user, role]
  );

  const resetCatalogToAlibaba = useCallback(async () => {
    if (!user?.email) return;
    await resetToAlibabaPakistanCatalog(user.uid, user.email);
  }, [user]);

  return (
    <FoodFlowContext.Provider
      value={{
        activePortal,
        setActivePortal,
        selectedBranchId,
        setSelectedBranchId,
        selectedBranch,
        orderType,
        setOrderType,
        mapsApiKey,
        wsConnected,
        lastRealtimePulse,
        realtimeNotice,
        organization,
        branches,
        categories,
        products,
        coupons,
        orders,
        workers,
        workerShifts,
        payments,
        refunds,
        workerEarnings,
        workerAdvances,
        workerSettlements,
        cashReconciliations,
        branchExpenses,
        ingredients,
        suppliers,
        recipes,
        branchInventory,
        inventoryTransactions,
        auditLogs,
        notifications,
        usersDirectory,
        cart,
        cartSubtotal,
        cartCount,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        reorderFromOrder,
        placeOrder,
        verifyWalletPayment,
        changeOrderStatus,
        toggleOrderItemComplete,
        assignOrderWorker,
        reportOrderDelay,
        processRefund,
        closeBranchDay,
        approveWeeklySettlement,
        paySettlement,
        adjustInventory,
        saveBranch,
        saveProduct,
        saveCategory,
        saveCoupon,
        saveWorker,
        saveSupplier,
        recordExpense,
        recordWorkerShiftAction,
        updateUserRole,
        recordAdvance,
        markNotificationRead,
        sendBroadcastNotification,
        updateOrganizationSettings,
        resetCatalogToAlibaba,
      }}
    >
      {children}
    </FoodFlowContext.Provider>
  );
};

export function useFoodFlow(): FoodFlowContextValue {
  const ctx = useContext(FoodFlowContext);
  if (!ctx) throw new Error('useFoodFlow must be used inside FoodFlowProvider');
  return ctx;
}
