export type UserRole =
  | 'customer'
  | 'waiter'
  | 'kitchen_staff'
  | 'rider'
  | 'branch_manager'
  | 'super_admin';

export type OrderType = 'DELIVERY' | 'PICKUP';

export type OrderStatus =
  | 'NEW'
  | 'BRANCH_ACCEPTED'
  | 'KITCHEN_QUEUED'
  | 'PREPARING'
  | 'READY'
  | 'READY_FOR_PICKUP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'COLLECTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export type PaymentMethod = 'COD' | 'EASYPAISA' | 'JAZZCASH' | 'DIGITAL';
export type PaymentStatus =
  | 'UNPAID'
  | 'PENDING'
  | 'PENDING_VERIFICATION'
  | 'PAID'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export interface Organization {
  id: string;
  name: string;
  currency: string;
  currencySymbol?: string;
  city?: string;
  country?: string;
  defaultTaxRate: number;
  supportEmail?: string;
  supportPhone?: string;
  easypaisaNumber?: string;
  easypaisaTitle?: string;
  jazzcashNumber?: string;
  jazzcashTitle?: string;
}

export interface Branch {
  id: string;
  orgId: string;
  name: string;
  code: string;
  address: string;
  phone?: string;
  lat: number;
  lng: number;
  deliveryRadiusKm: number;
  baseDeliveryFee: number;
  perKmDeliveryFee: number;
  freeDeliveryThreshold: number;
  taxRate: number;
  isActive: boolean;
  openHours?: string;
  managerUid?: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  addressLine: string;
  lat: number;
  lng: number;
  notes?: string;
}

export interface ProductVariant {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ProductAddon {
  id: string;
  name: string;
  price: number;
}

export interface MenuCategory {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  orgId: string;
  categoryId: string;
  name: string;
  description?: string;
  basePrice: number;
  prepTimeMinutes: number;
  imageUrl?: string;
  dietaryTag?: string;
  isAvailable: boolean;
  isFeatured?: boolean;
  variants?: ProductVariant[];
  addons?: ProductAddon[];
}

export interface Coupon {
  id: string;
  orgId: string;
  code: string;
  title?: string;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  isActive: boolean;
}

export interface OrderItem {
  productId: string;
  productName: string;
  variantId?: string;
  variantName?: string;
  addonIds?: string[];
  addonNames?: string[];
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  specialInstructions?: string;
  completed?: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  orgId: string;
  branchId: string;
  customerId: string;
  customerName?: string;
  customerPhone?: string;
  orderType: OrderType;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  couponCode?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  paymentSenderPhone?: string;
  deliveryAddress?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  specialInstructions?: string;
  priority?: 'NORMAL' | 'HIGH';
  kitchenWorkerId?: string;
  riderId?: string;
  prepTimeMinutes?: number;
  rejectionReason?: string;
  delayReason?: string;
  codCollected?: number;
  codDeposited?: boolean;
  staffUids?: string[];
  createdAt: unknown;
  updatedAt: unknown;
}

export interface OrderStatusHistoryEntry {
  id: string;
  orderId: string;
  customerId?: string;
  fromStatus: string;
  toStatus: string;
  changedByUid: string;
  changedByRole: string;
  reason?: string;
  createdAt: unknown;
}

export interface OrderAssignment {
  id: string;
  orderId: string;
  branchId: string;
  assignmentType: 'KITCHEN' | 'RIDER';
  workerId: string;
  workerName?: string;
  status: 'ASSIGNED' | 'ACCEPTED' | 'REJECTED' | 'COMPLETED' | 'REASSIGNED';
  reason?: string;
  assignedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Worker {
  id: string;
  uid?: string;
  orgId: string;
  branchId: string;
  fullName: string;
  role: 'waiter' | 'kitchen_staff' | 'rider' | 'branch_manager';
  isAvailable: boolean;
  activeTaskCount: number;
  baseShiftRate: number;
  perOrderIncentive: number;
  lat?: number;
  lng?: number;
  phone?: string;
}

export interface WorkerShift {
  id: string;
  orgId: string;
  branchId: string;
  workerId: string;
  workerUid?: string;
  shiftDate: string;
  startTime?: string;
  endTime?: string;
  status: 'SCHEDULED' | 'CLOCKED_IN' | 'COMPLETED' | 'ABSENT';
  clockInAt?: unknown;
  clockOutAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  orgId: string;
  branchId: string;
  orderId: string;
  customerId: string;
  method: PaymentMethod;
  amount: number;
  status: 'PENDING' | 'PENDING_VERIFICATION' | 'VERIFIED' | 'FAILED';
  idempotencyKey: string;
  gatewayRef?: string;
  senderPhone?: string;
  createdAt: unknown;
}

export interface RefundRecord {
  id: string;
  orgId: string;
  branchId: string;
  orderId: string;
  paymentId?: string;
  amount: number;
  reason: string;
  status: 'PENDING' | 'PROCESSED';
  approvedByUid: string;
  createdAt: unknown;
}

export interface WorkerEarning {
  id: string;
  orgId: string;
  branchId: string;
  workerId: string;
  workerUid?: string;
  type: 'BASE_WAGE' | 'SHIFT_WAGE' | 'ORDER_INCENTIVE' | 'TIP' | 'BONUS' | 'REVERSAL';
  amount: number;
  orderId?: string;
  description?: string;
  settled: boolean;
  settlementId?: string;
  createdAt: unknown;
}

export interface WorkerAdvance {
  id: string;
  orgId: string;
  branchId: string;
  workerId: string;
  workerUid?: string;
  type: 'ADVANCE' | 'APPROVED_DEDUCTION';
  amount: number;
  reason: string;
  approvedByUid: string;
  settled: boolean;
  settlementId?: string;
  createdAt: unknown;
}

export interface WorkerSettlement {
  id: string;
  orgId: string;
  branchId: string;
  workerId: string;
  workerUid?: string;
  workerName?: string;
  periodStart: string;
  periodEnd: string;
  grossEarnings: number;
  totalAdvances: number;
  netPayable: number;
  status: 'DRAFT' | 'APPROVED' | 'PAID';
  paidRef?: string;
  approvedByUid?: string;
  createdAt: unknown;
}

export interface CashReconciliation {
  id: string;
  orgId: string;
  branchId: string;
  businessDate: string;
  expectedCash: number;
  countedCash: number;
  variance: number;
  digitalTotal: number;
  refundTotal: number;
  expensesTotal: number;
  closingBalance: number;
  closedByUid: string;
  notes?: string;
  createdAt: unknown;
}

export interface BranchExpense {
  id: string;
  orgId: string;
  branchId: string;
  category: string;
  description?: string;
  amount: number;
  recordedByUid: string;
  createdAt: unknown;
}

export interface Ingredient {
  id: string;
  orgId: string;
  name: string;
  unit: string;
  unitCost: number;
  reorderPoint: number;
}

export interface Supplier {
  id: string;
  orgId: string;
  name: string;
  contactName?: string;
  phone: string;
  email?: string;
  leadTimeDays?: number;
}

export interface RecipeItem {
  ingredientId: string;
  qty: number;
}

export interface Recipe {
  id: string;
  orgId: string;
  productId: string;
  items: RecipeItem[];
}

export interface BranchInventoryItem {
  id: string;
  orgId: string;
  branchId: string;
  ingredientId: string;
  ingredientName?: string;
  unit?: string;
  quantityOnHand: number;
  reorderPoint: number;
  updatedAt: unknown;
}

export interface InventoryTransaction {
  id: string;
  orgId: string;
  branchId: string;
  ingredientId: string;
  type:
    | 'PURCHASE_RECEIPT'
    | 'RECIPE_DEDUCTION'
    | 'REVERSAL_RESTOCK'
    | 'TRANSFER_IN'
    | 'TRANSFER_OUT'
    | 'WASTAGE'
    | 'RECONCILIATION_ADJ';
  quantityDelta: number;
  referenceId?: string;
  notes?: string;
  actorUid: string;
  createdAt: unknown;
}

export interface AuditLog {
  id: string;
  orgId: string;
  branchId?: string;
  actorUid: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: string;
  createdAt: unknown;
}

export interface NotificationItem {
  id: string;
  orgId: string;
  branchId?: string;
  targetUid?: string;
  title: string;
  body: string;
  type?: string;
  isRead: boolean;
  createdAt: unknown;
}

export interface CartItem {
  cartKey: string;
  product: Product;
  variant?: ProductVariant;
  addons: ProductAddon[];
  quantity: number;
  specialInstructions?: string;
}

// Strict Order State Machine
export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  NEW: ['BRANCH_ACCEPTED', 'REJECTED', 'CANCELLED'],
  BRANCH_ACCEPTED: ['KITCHEN_QUEUED', 'CANCELLED', 'REJECTED'],
  KITCHEN_QUEUED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'READY_FOR_PICKUP', 'CANCELLED'],
  READY: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  READY_FOR_PICKUP: ['COLLECTED', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'REFUND_PENDING'],
  DELIVERED: ['REFUND_PENDING'],
  COLLECTED: ['REFUND_PENDING'],
  REJECTED: ['REFUND_PENDING'],
  CANCELLED: ['REFUND_PENDING'],
  REFUND_PENDING: ['REFUNDED'],
  REFUNDED: [],
};

export function canTransitionOrder(
  from: OrderStatus,
  to: OrderStatus,
  orderType: OrderType
): boolean {
  const allowed = VALID_ORDER_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) return false;
  if (orderType === 'DELIVERY' && (to === 'READY_FOR_PICKUP' || to === 'COLLECTED')) {
    return false;
  }
  if (orderType === 'PICKUP' && (to === 'READY' || to === 'OUT_FOR_DELIVERY' || to === 'DELIVERED')) {
    return false;
  }
  return true;
}
