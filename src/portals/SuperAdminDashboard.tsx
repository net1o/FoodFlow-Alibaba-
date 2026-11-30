import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileText,
  Layers,
  Lock,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  ShieldAlert,
  Tag,
  Truck,
  UserCheck,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { useFoodFlow } from '../context/FoodFlowContext.tsx';
import { formatPKR, roundMoney } from '../modules/core/businessLogic.ts';
import { StatusLabel } from '../components/StatusLabel.tsx';
import type { Branch, Coupon, Order, Product, UserRole, Worker } from '../types/foodflow.ts';

type AdminModuleId =
  | 'overview'
  | 'branches'
  | 'menu'
  | 'categories'
  | 'pricing'
  | 'orders'
  | 'customers'
  | 'workers'
  | 'roles'
  | 'attendance'
  | 'riders'
  | 'inventory'
  | 'suppliers'
  | 'finance'
  | 'settlements'
  | 'expenses'
  | 'refunds'
  | 'reports'
  | 'notifications'
  | 'audit'
  | 'settings';

const ADMIN_NAV_GROUPS: {
  group: string;
  items: { id: AdminModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    group: 'Executive',
    items: [
      { id: 'overview', label: '1. Overview & Analytics', icon: BarChart3 },
      { id: 'branches', label: '2. Branch Management', icon: Building2 },
    ],
  },
  {
    group: 'Catalog & Pricing',
    items: [
      { id: 'menu', label: '3. Menu & Products', icon: Utensils },
      { id: 'categories', label: '4. Categories & Variants', icon: Layers },
      { id: 'pricing', label: '5. Pricing & Promotions', icon: Tag },
    ],
  },
  {
    group: 'Orders & Guests',
    items: [
      { id: 'orders', label: '6. Order Management', icon: ClipboardList },
      { id: 'customers', label: '7. Customer Management', icon: Users },
    ],
  },
  {
    group: 'Workforce & Fleet',
    items: [
      { id: 'workers', label: '8. Worker Management', icon: UserCheck },
      { id: 'roles', label: '9. Roles & Permissions', icon: Lock },
      { id: 'attendance', label: '10. Attendance & Shifts', icon: Clock },
      { id: 'riders', label: '11. Rider Fleet', icon: Truck },
    ],
  },
  {
    group: 'Supply Chain',
    items: [
      { id: 'inventory', label: '12. Inventory & Transfers', icon: Package },
      { id: 'suppliers', label: '13. Supplier Management', icon: Truck },
    ],
  },
  {
    group: 'Finance & Payroll',
    items: [
      { id: 'finance', label: '14. Financial Ledger', icon: CreditCard },
      { id: 'settlements', label: '15. Earnings & Settlements', icon: Wallet },
      { id: 'expenses', label: '16. Branch Expenses', icon: Receipt },
      { id: 'refunds', label: '17. Refunds', icon: RefreshCw },
      { id: 'reports', label: '18. Reports & CSV', icon: FileText },
    ],
  },
  {
    group: 'Governance',
    items: [
      { id: 'notifications', label: '19. Notifications', icon: Bell },
      { id: 'audit', label: '20. Audit Logs', icon: ShieldAlert },
      { id: 'settings', label: '21. System Settings', icon: Settings },
    ],
  },
];

export const SuperAdminDashboard: React.FC = () => {
  const {
    organization,
    branches,
    categories,
    products,
    coupons,
    orders,
    usersDirectory,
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
    branchInventory,
    auditLogs,
    notifications,
    saveBranch,
    saveProduct,
    saveCategory,
    saveCoupon,
    saveWorker,
    saveSupplier,
    processRefund,
    approveWeeklySettlement,
    paySettlement,
    recordAdvance,
    adjustInventory,
    updateUserRole,
    sendBroadcastNotification,
    updateOrganizationSettings,
    resetCatalogToAlibaba,
  } = useFoodFlow();

  const [activeMod, setActiveMod] = useState<AdminModuleId>('overview');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');

  // Form states for live mutations
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCode, setNewBranchCode] = useState('');
  const [newBranchAddr, setNewBranchAddr] = useState('');

  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('350');
  const [newProdCat, setNewProdCat] = useState(categories[0]?.id || 'cat-samosas');

  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponVal, setNewCouponVal] = useState('15');

  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerRole, setNewWorkerRole] = useState<Worker['role']>('rider');
  const [newWorkerBranch, setNewWorkerBranch] = useState(branches[0]?.id || 'branch-alibaba-main');

  const [refundModalOrder, setRefundModalOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const [advWorkerId, setAdvWorkerId] = useState(workers[0]?.id || '');
  const [advAmt, setAdvAmt] = useState('500');
  const [advReason, setAdvReason] = useState('');

  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');

  const [orgNameEdit, setOrgNameEdit] = useState(organization.name);
  const [orgTaxEdit, setOrgTaxEdit] = useState(String((organization.defaultTaxRate * 100).toFixed(2)));
  const [orgPhoneEdit, setOrgPhoneEdit] = useState(organization.supportPhone || '+92 323 5967989');
  const [easypaisaNumEdit, setEasypaisaNumEdit] = useState(organization.easypaisaNumber || '0323-5967989');
  const [easypaisaTitleEdit, setEasypaisaTitleEdit] = useState(organization.easypaisaTitle || organization.name);
  const [jazzcashNumEdit, setJazzcashNumEdit] = useState(organization.jazzcashNumber || '0302-5995845');
  const [jazzcashTitleEdit, setJazzcashTitleEdit] = useState(organization.jazzcashTitle || organization.name);
  const [resettingCatalog, setResettingCatalog] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const filteredOrders = useMemo(
    () => (branchFilter === 'ALL' ? orders : orders.filter((o) => o.branchId === branchFilter)),
    [orders, branchFilter]
  );

  const totalRevenue = useMemo(
    () =>
      roundMoney(
        filteredOrders
          .filter((o) => !['REJECTED', 'CANCELLED', 'REFUNDED'].includes(o.status))
          .reduce((s, o) => s + o.totalAmount, 0)
      ),
    [filteredOrders]
  );

  const totalExpenses = useMemo(
    () => roundMoney(branchExpenses.reduce((s, e) => s + e.amount, 0)),
    [branchExpenses]
  );

  const totalRefunds = useMemo(
    () => roundMoney(refunds.reduce((s, r) => s + r.amount, 0)),
    [refunds]
  );

  const downloadOrdersCSV = () => {
    const header = 'OrderNumber,BranchId,Type,Status,PaymentMethod,PaymentStatus,SubtotalPKR,TaxPKR,TotalPKR\n';
    const rows = filteredOrders
      .map(
        (o) =>
          `${o.orderNumber},${o.branchId},${o.orderType},${o.status},${o.paymentMethod},${o.paymentStatus},${o.subtotal},${o.taxAmount},${o.totalAmount}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alibaba-samosa-financial-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-[#FAF9F7] min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row">
      {/* Mobile Compact Module Switcher (< lg) */}
      <div className="lg:hidden bg-white border-b border-stone-200 p-3 space-y-2 sticky top-16 z-30">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85D04]">
            Admin HQ · {organization.name}
          </span>
          <select
            aria-label="Admin Module"
            value={activeMod}
            onChange={(e) => setActiveMod(e.target.value as AdminModuleId)}
            className="px-2.5 py-1.5 text-xs font-semibold bg-stone-900 text-white rounded-md max-w-[60%]"
          >
            {ADMIN_NAV_GROUPS.flatMap((g) => g.items).map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 256px HQ Sidebar (Desktop) */}
      <aside className="hidden lg:block w-64 bg-white border-r border-stone-200 p-4 space-y-5 shrink-0 max-h-[calc(100vh-4rem)] overflow-y-auto sticky top-16">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#E85D04]">
            Head Office HQ
          </p>
          <p className="font-display text-lg font-bold text-stone-950">{organization.name}</p>
        </div>

        <div className="space-y-4">
          {ADMIN_NAV_GROUPS.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                {grp.group}
              </p>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = activeMod === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveMod(item.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-left transition-colors ${
                      active
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-6xl min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-stone-950">
            {ADMIN_NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeMod)?.label}
          </h1>
          {branches.length > 1 && (
            <div className="flex items-center gap-3">
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-stone-200 rounded-md"
              >
                <option value="ALL">All Branches ({branches.length})</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {statusBanner && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex justify-between">
            <span>{statusBanner}</span>
            <button type="button" onClick={() => setStatusBanner(null)} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {/* 1. Overview & Analytics */}
        {activeMod === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Gross Order Volume</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-stone-950 mt-1">
                  {formatPKR(totalRevenue)}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Total Orders</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-stone-950 mt-1">
                  {filteredOrders.length}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Active Workforce</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-stone-950 mt-1">
                  {workers.filter((w) => w.isAvailable).length} / {workers.length}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Low Stock Alerts</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-amber-600 mt-1">
                  {branchInventory.filter((i) => i.quantityOnHand <= i.reorderPoint).length}
                </p>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-lg font-bold">Store Performance Summary</h2>
              <div className="divide-y divide-stone-100">
                {branches.map((b) => {
                  const bOrders = orders.filter((o) => o.branchId === b.id);
                  const bRev = roundMoney(bOrders.reduce((s, o) => s + o.totalAmount, 0));
                  return (
                    <div key={b.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-stone-900">{b.name}</p>
                        <p className="text-xs text-stone-500">
                          {b.code} · Radius {b.deliveryRadiusKm} km · {bOrders.length} orders
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-bold">{formatPKR(bRev)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 2. Branch Management */}
        {activeMod === 'branches' && (
          <div className="space-y-6">
            <div className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                placeholder="Branch Name (e.g. DHA Phase 5)"
                className="px-3 py-2 text-sm border border-stone-200 rounded-md"
              />
              <input
                type="text"
                value={newBranchCode}
                onChange={(e) => setNewBranchCode(e.target.value)}
                placeholder="Code (e.g. ISB-F10)"
                className="px-3 py-2 text-sm border border-stone-200 rounded-md uppercase"
              />
              <input
                type="text"
                value={newBranchAddr}
                onChange={(e) => setNewBranchAddr(e.target.value)}
                placeholder="Islamabad Sector / Street Address"
                className="px-3 py-2 text-sm border border-stone-200 rounded-md"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newBranchName.trim() || !newBranchCode.trim()) return;
                  const b: Branch = {
                    id: `branch-${Date.now()}`,
                    orgId: organization.id,
                    name: newBranchName.trim(),
                    code: newBranchCode.trim().toUpperCase(),
                    address: newBranchAddr.trim() || 'Islamabad, Pakistan',
                    lat: 33.6844,
                    lng: 73.0479,
                    deliveryRadiusKm: 12,
                    baseDeliveryFee: 100,
                    perKmDeliveryFee: 20,
                    freeDeliveryThreshold: 1500,
                    taxRate: organization.defaultTaxRate,
                    isActive: true,
                    openHours: '07:00 AM – 11:30 PM',
                  };
                  await saveBranch(b, true);
                  setNewBranchName('');
                  setNewBranchCode('');
                  setNewBranchAddr('');
                  setStatusBanner(`Created branch ${b.name}`);
                }}
                className="px-4 py-2 rounded-md bg-stone-900 text-white text-xs font-semibold"
              >
                Add Branch (Optional)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {branches.map((b) => (
                <div key={b.id} className="bg-white border border-stone-200 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#E85D04]">{b.code}</span>
                    <button
                      type="button"
                      onClick={() => void saveBranch({ ...b, isActive: !b.isActive })}
                      className={`text-xs font-semibold px-2 py-0.5 rounded ${
                        b.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {b.isActive ? 'Open' : 'Paused'}
                    </button>
                  </div>
                  <h3 className="font-display font-bold text-stone-950">{b.name}</h3>
                  <p className="text-xs text-stone-500">{b.address}</p>
                  <p className="text-xs font-mono text-stone-700 pt-1">
                    Radius {b.deliveryRadiusKm} km · Base {formatPKR(b.baseDeliveryFee)} + {formatPKR(b.perKmDeliveryFee)}/km
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. Menu & Products */}
        {activeMod === 'menu' && (
          <div className="space-y-6">
            <div className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                placeholder="New Dish Name"
                className="px-3 py-2 text-sm border border-stone-200 rounded-md"
              />
              <select
                value={newProdCat}
                onChange={(e) => setNewProdCat(e.target.value)}
                className="px-3 py-2 text-sm border border-stone-200 rounded-md"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="10"
                value={newProdPrice}
                onChange={(e) => setNewProdPrice(e.target.value)}
                placeholder="Base Price (Rs.)"
                className="px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newProdName.trim()) return;
                  const p: Product = {
                    id: `prod-${Date.now()}`,
                    orgId: organization.id,
                    categoryId: categories.some((c) => c.id === newProdCat)
                      ? newProdCat
                      : categories[0]?.id || 'cat-samosas',
                    name: newProdName.trim(),
                    description: 'Fresh street snack prepared to order at Ali Baba Samosa Chat Islamabad.',
                    basePrice: Number(newProdPrice) || 250,
                    prepTimeMinutes: 10,
                    imageUrl: '/src/assets/images/alibaba_samosa_box_1795892316918.jpg',
                    isAvailable: true,
                    isFeatured: false,
                  };
                  await saveProduct(p, true);
                  setNewProdName('');
                  setStatusBanner(`Added menu item "${p.name}" and synced to server pricing engine.`);
                }}
                className="px-4 py-2 rounded-md bg-[#E85D04] text-white text-xs font-semibold"
              >
                Publish Menu Item
              </button>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
              {products.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-12 h-12 rounded-md object-cover bg-stone-100"
                    />
                    <div>
                      <p className="text-sm font-semibold text-stone-900">{p.name}</p>
                      <p className="text-xs text-stone-500">
                        {p.variants?.length || 0} variants · {p.addons?.length || 0} add-ons · {p.prepTimeMinutes}m prep
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums font-bold text-sm">
                      {formatPKR(p.basePrice)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void saveProduct({ ...p, isAvailable: !p.isAvailable })}
                      className={`text-xs font-semibold px-2.5 py-1 rounded ${
                        p.isAvailable ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {p.isAvailable ? 'In Stock' : 'Out of Stock'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Categories & Variants */}
        {activeMod === 'categories' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {categories.map((cat) => (
              <div key={cat.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-stone-900">{cat.name}</p>
                  <p className="text-xs text-stone-500">
                    Slug: {cat.slug} · Order #{cat.sortOrder} ·{' '}
                    {products.filter((p) => p.categoryId === cat.id).length} dishes
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void saveCategory({ ...cat, isActive: !cat.isActive })}
                  className={`text-xs font-semibold px-2.5 py-1 rounded ${
                    cat.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {cat.isActive ? 'Visible' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 5. Pricing & Promotions */}
        {activeMod === 'pricing' && (
          <div className="space-y-5">
            <div className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value)}
                placeholder="Promo Code (e.g. CHAI15)"
                className="px-3 py-2 text-sm border border-stone-200 rounded-md uppercase"
              />
              <input
                type="number"
                value={newCouponVal}
                onChange={(e) => setNewCouponVal(e.target.value)}
                placeholder="Discount %"
                className="px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newCouponCode.trim()) return;
                  const c: Coupon = {
                    id: `coup-${Date.now()}`,
                    orgId: organization.id,
                    code: newCouponCode.trim().toUpperCase(),
                    title: `${newCouponVal}% Off Orders Rs. 500+`,
                    discountType: 'PERCENT',
                    discountValue: Number(newCouponVal) || 10,
                    minOrderAmount: 500,
                    isActive: true,
                  };
                  await saveCoupon(c, true);
                  setNewCouponCode('');
                  setStatusBanner(`Promo code ${c.code} activated.`);
                }}
                className="px-4 py-2 rounded-md bg-stone-900 text-white text-xs font-semibold"
              >
                Create Promo Code
              </button>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
              {coupons.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-sm text-[#E85D04]">{c.code}</span>
                    <p className="text-xs text-stone-600">
                      {c.title} · Min order {formatPKR(c.minOrderAmount)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void saveCoupon({ ...c, isActive: !c.isActive })}
                    className={`text-xs font-semibold px-2.5 py-1 rounded ${
                      c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {c.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. Order Management */}
        {activeMod === 'orders' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {filteredOrders.map((o) => (
              <div key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm">{o.orderNumber}</span>
                    <StatusLabel status={o.status} />
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {branches.find((b) => b.id === o.branchId)?.name} · {o.orderType} · {o.paymentMethod} ·{' '}
                    {o.customerName || 'Guest'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums font-bold text-sm">
                    {formatPKR(o.totalAmount)}
                  </span>
                  {o.paymentStatus === 'PAID' && o.status !== 'REFUNDED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRefundModalOrder(o);
                        setRefundReason('');
                      }}
                      className="text-xs font-semibold text-red-700 hover:underline"
                    >
                      Issue Refund
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 7. Customer Management */}
        {activeMod === 'customers' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {usersDirectory
              .filter((u) => u.role === 'customer')
              .map((u) => (
                <div key={u.uid} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-stone-900">{u.displayName}</p>
                    <p className="text-xs text-stone-500 font-mono">{u.uid}</p>
                  </div>
                  <span className="font-mono text-xs text-stone-600">
                    {orders.filter((o) => o.customerId === u.uid).length} orders
                  </span>
                </div>
              ))}
          </div>
        )}

        {/* 8. Worker Management */}
        {activeMod === 'workers' && (
          <div className="space-y-5">
            <div className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                value={newWorkerName}
                onChange={(e) => setNewWorkerName(e.target.value)}
                placeholder="Staff Full Name"
                className="px-3 py-2 text-sm border border-stone-200 rounded-md"
              />
              <select
                value={newWorkerRole}
                onChange={(e) => setNewWorkerRole(e.target.value as Worker['role'])}
                className="px-3 py-2 text-sm border border-stone-200 rounded-md"
              >
                <option value="rider">Delivery Rider</option>
                <option value="kitchen_staff">Kitchen Staff</option>
                <option value="waiter">Waiter / Counter</option>
                <option value="branch_manager">Branch Manager</option>
              </select>
              <select
                value={newWorkerBranch}
                onChange={(e) => setNewWorkerBranch(e.target.value)}
                className="px-3 py-2 text-sm border border-stone-200 rounded-md"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={async () => {
                  if (!newWorkerName.trim()) return;
                  const w: Worker = {
                    id: `wrk-${Date.now()}`,
                    orgId: organization.id,
                    branchId: branches.some((b) => b.id === newWorkerBranch)
                      ? newWorkerBranch
                      : branches[0]?.id || 'branch-alibaba-main',
                    fullName: newWorkerName.trim(),
                    role: newWorkerRole,
                    isAvailable: true,
                    activeTaskCount: 0,
                    baseShiftRate: newWorkerRole === 'rider' ? 1600 : 2200,
                    perOrderIncentive: newWorkerRole === 'rider' ? 70 : 30,
                  };
                  await saveWorker(w, true);
                  setNewWorkerName('');
                  setStatusBanner(`Added ${w.fullName} to workforce roster.`);
                }}
                className="px-4 py-2 rounded-md bg-stone-900 text-white text-xs font-semibold"
              >
                Hire / Add Worker
              </button>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
              {workers.map((w) => (
                <div key={w.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-stone-900">{w.fullName}</p>
                    <p className="text-xs text-stone-500">
                      {w.role.replace(/_/g, ' ')} · {branches.find((b) => b.id === w.branchId)?.code} · Base {formatPKR(w.baseShiftRate)}/shift
                    </p>
                  </div>
                  <span className="text-xs font-mono text-stone-700">
                    {w.activeTaskCount} active tasks
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. Roles & Permissions */}
        {activeMod === 'roles' && (
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <p className="text-xs text-stone-600">
              Enforced in Firestore Security Rules &amp; Backend Middleware. Assign organizational roles cleanly:
            </p>
            <div className="divide-y divide-stone-100">
              {usersDirectory.map((u) => (
                <div key={u.uid} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{u.displayName}</p>
                    <p className="text-xs text-stone-500 font-mono">{u.uid}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={u.role}
                      onChange={(e) =>
                        void updateUserRole(
                          u.uid,
                          e.target.value as UserRole,
                          u.branchId || branches[0]?.id
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-stone-200 rounded-md"
                    >
                      <option value="customer">customer</option>
                      <option value="waiter">waiter</option>
                      <option value="kitchen_staff">kitchen_staff</option>
                      <option value="rider">rider</option>
                      <option value="branch_manager">branch_manager</option>
                      <option value="super_admin">super_admin</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 10. Attendance & Shifts */}
        {activeMod === 'attendance' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {workerShifts.map((s) => {
              const w = workers.find((wk) => wk.id === s.workerId);
              return (
                <div key={s.id} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-stone-900">{w?.fullName || s.workerId}</p>
                    <p className="text-xs text-stone-500">
                      {s.shiftDate} · {s.startTime || '—'} to {s.endTime || 'Ongoing'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-stone-100">
                    {s.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* 11. Rider Fleet */}
        {activeMod === 'riders' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {workers
              .filter((w) => w.role === 'rider')
              .map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-stone-900">{r.fullName}</p>
                    <p className="text-xs text-stone-500">
                      {branches.find((b) => b.id === r.branchId)?.name} · {r.activeTaskCount} active deliveries
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded ${
                      r.isAvailable ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {r.isAvailable ? 'Online' : 'Offline'}
                  </span>
                </div>
              ))}
          </div>
        )}

        {/* 12. Inventory & Transfers */}
        {activeMod === 'inventory' && (
          <div className="bg-white border border-stone-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-stone-50 text-xs uppercase text-stone-500 border-b border-stone-200">
                <tr>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Ingredient</th>
                  <th className="px-4 py-3">On Hand</th>
                  <th className="px-4 py-3">Reorder</th>
                  <th className="px-4 py-3 text-right">Quick Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {branchInventory
                  .filter((i) => branchFilter === 'ALL' || i.branchId === branchFilter)
                  .map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-4 py-3 text-xs font-mono">
                        {branches.find((b) => b.id === inv.branchId)?.code}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {inv.ingredientName ||
                          ingredients.find((g) => g.id === inv.ingredientId)?.name ||
                          inv.ingredientId}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {inv.quantityOnHand} {inv.unit}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-stone-500">
                        {inv.reorderPoint}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void adjustInventory({
                              inventoryItem: inv,
                              type: 'PURCHASE_RECEIPT',
                              quantityDelta: 25,
                              notes: 'HQ Purchase Restock (+25)',
                            })
                          }
                          className="text-xs font-semibold text-[#E85D04] hover:underline"
                        >
                          +25 Restock
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 13. Suppliers */}
        {activeMod === 'suppliers' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {suppliers.map((sup) => (
              <div key={sup.id} className="p-4 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-stone-900">{sup.name}</p>
                  <p className="text-xs text-stone-500">
                    {sup.contactName} · {sup.phone} · {sup.email}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-stone-600">
                    Lead: {sup.leadTimeDays || 1}d
                  </span>
                  <button
                    type="button"
                    onClick={() => void saveSupplier({ ...sup, leadTimeDays: sup.leadTimeDays || 1 })}
                    className="text-xs font-semibold text-stone-600 hover:underline"
                  >
                    Verify
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 14. Financial Ledger */}
        {activeMod === 'finance' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Verified Payments</p>
                <p className="font-mono tabular-nums text-xl font-bold mt-1">
                  {formatPKR(roundMoney(payments.reduce((s, p) => s + p.amount, 0)))}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Branch Expenses</p>
                <p className="font-mono tabular-nums text-xl font-bold text-amber-700 mt-1">
                  -{formatPKR(totalExpenses)}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Refunds Processed</p>
                <p className="font-mono tabular-nums text-xl font-bold text-red-700 mt-1">
                  -{formatPKR(totalRefunds)}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Daily Closings Logged</p>
                <p className="font-mono tabular-nums text-xl font-bold mt-1">
                  {cashReconciliations.length}
                </p>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
              {payments.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-mono font-semibold text-xs">{p.id}</p>
                    <p className="text-xs text-stone-500">
                      Order {p.orderId} · {p.method} · Ref {p.gatewayRef || p.idempotencyKey}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-emerald-700">
                    {formatPKR(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 15. Worker Earnings & Weekly Settlements */}
        {activeMod === 'settlements' && (
          <div className="space-y-6">
            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-bold">
                Record Approved Advance or Deduction
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select
                  value={advWorkerId}
                  onChange={(e) => setAdvWorkerId(e.target.value)}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-md"
                >
                  {workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={advAmt}
                  onChange={(e) => setAdvAmt(e.target.value)}
                  placeholder="Amount (Rs.)"
                  className="px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
                />
                <input
                  type="text"
                  value={advReason}
                  onChange={(e) => setAdvReason(e.target.value)}
                  placeholder="Advance reason..."
                  className="px-3 py-2 text-sm border border-stone-200 rounded-md"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const w = workers.find((x) => x.id === advWorkerId);
                    if (!w || !Number(advAmt)) return;
                    await recordAdvance({
                      worker: w,
                      amount: Number(advAmt),
                      reason: advReason || 'Approved mid-week advance',
                      type: 'ADVANCE',
                    });
                    setAdvReason('');
                    setStatusBanner(`Logged ${formatPKR(Number(advAmt))} advance for ${w.fullName}.`);
                  }}
                  className="px-4 py-2 rounded-md bg-stone-900 text-white text-xs font-semibold"
                >
                  Record Advance
                </button>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
              {workers.map((w) => {
                const unsettledErn = roundMoney(
                  workerEarnings
                    .filter((e) => e.workerId === w.id && !e.settled)
                    .reduce((s, e) => s + e.amount, 0)
                );
                const unsettledAdv = roundMoney(
                  workerAdvances
                    .filter((a) => a.workerId === w.id && !a.settled)
                    .reduce((s, a) => s + a.amount, 0)
                );
                const net = roundMoney(Math.max(0, unsettledErn - unsettledAdv));
                return (
                  <div key={w.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-stone-900">{w.fullName}</p>
                      <p className="text-xs text-stone-500">
                        Unsettled Gross {formatPKR(unsettledErn)} − Advances {formatPKR(unsettledAdv)} ={' '}
                        <strong className="font-mono text-stone-900">Net {formatPKR(net)}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={unsettledErn === 0 && unsettledAdv === 0}
                      onClick={async () => {
                        const today = new Date().toISOString().slice(0, 10);
                        await approveWeeklySettlement(w, today, today);
                        setStatusBanner(`Approved weekly settlement (${formatPKR(net)}) for ${w.fullName}.`);
                      }}
                      className="px-3 py-1.5 rounded-md bg-[#E85D04] disabled:opacity-40 text-white text-xs font-semibold"
                    >
                      Approve Weekly Settlement
                    </button>
                  </div>
                );
              })}
            </div>

            {workerSettlements.length > 0 && (
              <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
                {workerSettlements.map((stl) => (
                  <div key={stl.id} className="p-4 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-semibold">{stl.workerName || stl.workerId}</p>
                      <p className="text-xs text-stone-500">
                        {stl.periodStart} · Net {formatPKR(stl.netPayable)} · {stl.status}
                      </p>
                    </div>
                    {stl.status !== 'PAID' ? (
                      <button
                        type="button"
                        onClick={() =>
                          void paySettlement(stl, `IBFT-${Date.now().toString().slice(-6)}`)
                        }
                        className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Mark Paid (EasyPaisa / IBFT)
                      </button>
                    ) : (
                      <span className="font-mono text-xs text-emerald-700 font-semibold">
                        PAID ({stl.paidRef})
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 16. Branch Expenses */}
        {activeMod === 'expenses' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {branchExpenses.map((e) => (
              <div key={e.id} className="p-4 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold">{e.category}</p>
                  <p className="text-xs text-stone-500">
                    {branches.find((b) => b.id === e.branchId)?.code} · {e.description}
                  </p>
                </div>
                <span className="font-mono tabular-nums font-bold text-amber-800">
                  {formatPKR(e.amount)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* 17. Refunds */}
        {activeMod === 'refunds' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {refunds.length === 0 ? (
              <p className="p-8 text-center text-sm text-stone-500">
                No refunds processed. Issue refunds directly from Module 6 (Order Management).
              </p>
            ) : (
              refunds.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold">Order {r.orderId}</p>
                    <p className="text-xs text-stone-500">{r.reason}</p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-red-700">
                    -{formatPKR(r.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* 18. Reports */}
        {activeMod === 'reports' && (
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Exportable Financial &amp; Operations Reports</h2>
            <p className="text-sm text-stone-600">
              Download verified order, GST, delivery fee, and EasyPaisa/JazzCash/COD payment data in PKR.
            </p>
            <button
              type="button"
              onClick={downloadOrdersCSV}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-stone-900 text-white text-sm font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>Export Financial Orders CSV (PKR)</span>
            </button>
          </div>
        )}

        {/* 19. Notifications */}
        {activeMod === 'notifications' && (
          <div className="space-y-5">
            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-bold">Send Operational Announcement</h2>
              <input
                type="text"
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Alert title..."
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
              />
              <input
                type="text"
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                placeholder="Message body..."
                className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!notifTitle.trim() || !notifBody.trim()) return;
                  await sendBroadcastNotification({ title: notifTitle, body: notifBody });
                  setNotifTitle('');
                  setNotifBody('');
                  setStatusBanner('Broadcast alert sent.');
                }}
                className="px-4 py-2 rounded-md bg-[#E85D04] text-white text-xs font-semibold"
              >
                Dispatch Alert
              </button>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
              {notifications.slice(0, 15).map((n) => (
                <div key={n.id} className="p-4 text-sm">
                  <p className="font-semibold text-stone-900">{n.title}</p>
                  <p className="text-xs text-stone-600">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 20. Audit Logs */}
        {activeMod === 'audit' && (
          <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
            {auditLogs.slice(0, 40).map((log) => (
              <div key={log.id} className="p-3.5 text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-stone-900">{log.action}</span> ·{' '}
                  <span className="text-stone-700">{log.details}</span>
                </div>
                <span className="text-stone-500 font-mono">
                  {log.actorEmail || log.actorUid} ({log.actorRole})
                </span>
              </div>
            ))}
          </div>
        )}

        {/* 21. System Settings */}
        {activeMod === 'settings' && (
          <div className="space-y-6 max-w-2xl">
            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold">
                Store &amp; Pakistani Wallet Settings (EasyPaisa / JazzCash)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    Brand Name
                  </label>
                  <input
                    type="text"
                    value={orgNameEdit}
                    onChange={(e) => setOrgNameEdit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    Support Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={orgPhoneEdit}
                    onChange={(e) => setOrgPhoneEdit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    GST / Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={orgTaxEdit}
                    onChange={(e) => setOrgTaxEdit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    Currency
                  </label>
                  <input
                    type="text"
                    disabled
                    value="PKR (Rs.) — Pakistan"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md bg-stone-50 text-stone-600"
                  />
                </div>
              </div>

              <div className="border-t border-stone-100 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-emerald-700 mb-1">
                    EasyPaisa Account / Till Number
                  </label>
                  <input
                    type="text"
                    value={easypaisaNumEdit}
                    onChange={(e) => setEasypaisaNumEdit(e.target.value)}
                    placeholder="0345-xxxxxxx"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-emerald-700 mb-1">
                    EasyPaisa Account Title
                  </label>
                  <input
                    type="text"
                    value={easypaisaTitleEdit}
                    onChange={(e) => setEasypaisaTitleEdit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-red-700 mb-1">
                    JazzCash Account / Till Number
                  </label>
                  <input
                    type="text"
                    value={jazzcashNumEdit}
                    onChange={(e) => setJazzcashNumEdit(e.target.value)}
                    placeholder="0300-xxxxxxx"
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-red-700 mb-1">
                    JazzCash Account Title
                  </label>
                  <input
                    type="text"
                    value={jazzcashTitleEdit}
                    onChange={(e) => setJazzcashTitleEdit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await updateOrganizationSettings({
                    ...organization,
                    name: orgNameEdit.trim() || organization.name,
                    currency: 'PKR',
                    currencySymbol: 'Rs.',
                    supportPhone: orgPhoneEdit.trim() || organization.supportPhone,
                    defaultTaxRate: (Number(orgTaxEdit) || 5) / 100,
                    easypaisaNumber: easypaisaNumEdit.trim(),
                    easypaisaTitle: easypaisaTitleEdit.trim(),
                    jazzcashNumber: jazzcashNumEdit.trim(),
                    jazzcashTitle: jazzcashTitleEdit.trim(),
                  });
                  setStatusBanner('Store & EasyPaisa/JazzCash wallet settings saved.');
                }}
                className="px-4 py-2.5 rounded-md bg-stone-900 hover:bg-[#E85D04] text-white text-xs font-semibold"
              >
                Save Store &amp; Wallet Settings
              </button>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 space-y-2">
              <h3 className="font-display text-base font-bold text-stone-950">
                Sync Database to Ali Baba Samosa Chat (Single Store, Islamabad, PKR)
              </h3>
              <p className="text-xs text-stone-600">
                Use this once if your Firestore database still shows old demo or Lahore items. It cleanly resets branches, menu, coupons, staff, inventory, and suppliers to the single Farash Town, Islamabad store.
              </p>
              <button
                type="button"
                disabled={resettingCatalog}
                onClick={async () => {
                  setResettingCatalog(true);
                  try {
                    await resetCatalogToAlibaba();
                    setStatusBanner('Database synced to Ali Baba Samosa Chat (Farash Town, Islamabad, PKR).');
                  } finally {
                    setResettingCatalog(false);
                  }
                }}
                className="px-4 py-2 rounded-md bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {resettingCatalog ? 'Syncing Database...' : 'Reset & Sync Islamabad Catalog'}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Refund Modal */}
      {refundModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Issue Refund for {refundModalOrder.orderNumber}
            </h2>
            <p className="text-xs text-stone-600">
              Refundable Total: {formatPKR(refundModalOrder.totalAmount)}
            </p>
            <input
              type="text"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Refund reason (required for audit log)"
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundModalOrder(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!refundReason.trim()) return;
                  await processRefund(
                    refundModalOrder,
                    refundModalOrder.totalAmount,
                    refundReason.trim()
                  );
                  setRefundModalOrder(null);
                  setStatusBanner(`Refund processed for ${refundModalOrder.orderNumber}.`);
                }}
                className="px-4 py-2 rounded-md bg-red-600 text-white text-xs font-semibold"
              >
                Confirm Refund
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
