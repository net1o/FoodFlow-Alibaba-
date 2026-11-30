import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  DollarSign,
  Package,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useFoodFlow } from '../context/FoodFlowContext.tsx';
import { formatPKR, roundMoney, scoreWorkerAssignments } from '../modules/core/businessLogic.ts';
import { SEED_BRANCHES } from '../modules/catalog/seedData.ts';
import type { BranchInventoryItem, Order } from '../types/foodflow.ts';
import { StatusLabel } from '../components/StatusLabel.tsx';
import { DeliveryCoverageAndTrackingMap } from '../components/maps/FoodFlowMap.tsx';

export const BranchDashboard: React.FC = () => {
  const { role, assignedBranchId } = useAuth();
  const {
    branches,
    selectedBranchId,
    setSelectedBranchId,
    orders,
    workers,
    branchInventory,
    branchExpenses,
    cashReconciliations,
    refunds,
    mapsApiKey,
    changeOrderStatus,
    verifyWalletPayment,
    assignOrderWorker,
    adjustInventory,
    closeBranchDay,
    recordExpense,
    saveWorker,
  } = useFoodFlow();

  const effectiveBranchId =
    role !== 'super_admin' && assignedBranchId ? assignedBranchId : selectedBranchId;
  const branch = branches.find((b) => b.id === effectiveBranchId) || branches[0] || SEED_BRANCHES[0];

  const [tab, setTab] = useState<'orders' | 'dispatch' | 'inventory' | 'closing'>('orders');
  const [rejectModalOrder, setRejectModalOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [countedCashInput, setCountedCashInput] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [closingMessage, setClosingMessage] = useState<string | null>(null);

  const [expCategory, setExpCategory] = useState('Fresh Produce & Spices');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  const [invModal, setInvModal] = useState<BranchInventoryItem | null>(null);
  const [invDelta, setInvDelta] = useState('10');
  const [invType, setInvType] = useState<'PURCHASE_RECEIPT' | 'WASTAGE' | 'RECONCILIATION_ADJ'>(
    'PURCHASE_RECEIPT'
  );
  const [invNotes, setInvNotes] = useState('');

  const branchOrders = useMemo(
    () => orders.filter((o) => o.branchId === branch.id),
    [orders, branch.id]
  );
  const branchWorkers = useMemo(
    () => workers.filter((w) => w.branchId === branch.id),
    [workers, branch.id]
  );
  const inventoryItems = useMemo(
    () => branchInventory.filter((i) => i.branchId === branch.id),
    [branchInventory, branch.id]
  );
  const lowStockItems = useMemo(
    () => inventoryItems.filter((i) => i.quantityOnHand <= i.reorderPoint),
    [inventoryItems]
  );

  const dailyTotals = useMemo(() => {
    const validOrders = branchOrders.filter((o) => !['REJECTED', 'CANCELLED'].includes(o.status));
    const expectedCash = roundMoney(
      validOrders
        .filter((o) => o.paymentMethod === 'COD' && o.paymentStatus === 'PAID')
        .reduce((s, o) => s + (o.codCollected ?? o.totalAmount), 0)
    );
    const digitalTotal = roundMoney(
      validOrders
        .filter(
          (o) =>
            ['DIGITAL', 'EASYPAISA', 'JAZZCASH'].includes(o.paymentMethod) &&
            o.paymentStatus === 'PAID'
        )
        .reduce((s, o) => s + o.totalAmount, 0)
    );
    const refundTotal = roundMoney(
      refunds.filter((r) => r.branchId === branch.id).reduce((s, r) => s + r.amount, 0)
    );
    const expensesTotal = roundMoney(
      branchExpenses.filter((e) => e.branchId === branch.id).reduce((s, e) => s + e.amount, 0)
    );
    return { expectedCash, digitalTotal, refundTotal, expensesTotal };
  }, [branchOrders, refunds, branchExpenses, branch.id]);

  const handleRejectSubmit = async () => {
    if (!rejectModalOrder || !rejectReason.trim()) return;
    await changeOrderStatus({
      order: rejectModalOrder,
      toStatus: 'REJECTED',
      reason: rejectReason.trim(),
    });
    setRejectModalOrder(null);
    setRejectReason('');
  };

  const handleRunSmartAssign = async (order: Order, type: 'KITCHEN' | 'RIDER') => {
    const ranked = scoreWorkerAssignments({
      workers: branchWorkers,
      branch,
      assignmentType: type,
      priority: order.priority,
      deliveryLat: order.deliveryLat,
      deliveryLng: order.deliveryLng,
    });
    if (ranked.length === 0) return;
    await assignOrderWorker({
      order,
      worker: ranked[0].worker,
      assignmentType: type,
      reason: `Smart dispatch (${ranked[0].reason})`,
    });
  };

  return (
    <div className="bg-[#FAF9F7] min-h-[calc(100vh-4rem)] p-4 sm:p-6 space-y-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E85D04]">
              Branch Operations Console · {branch.code}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-950">
              {branch.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {role === 'super_admin' && branches.length > 1 && (
              <select
                value={branch.id}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-stone-200 rounded-md font-medium"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <p className="text-xs font-medium text-stone-500">Active Branch Orders</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-stone-950 mt-1">
              {branchOrders.filter((o) => !['DELIVERED', 'COLLECTED', 'REJECTED', 'CANCELLED', 'REFUNDED'].includes(o.status)).length}
            </p>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <p className="text-xs font-medium text-stone-500">Available Staff / Riders</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-stone-950 mt-1">
              {branchWorkers.filter((w) => w.isAvailable).length} / {branchWorkers.length}
            </p>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <p className="text-xs font-medium text-stone-500">Low Stock Alerts</p>
            <p className={`font-mono tabular-nums text-2xl font-bold mt-1 ${lowStockItems.length > 0 ? 'text-amber-600' : 'text-emerald-700'}`}>
              {lowStockItems.length}
            </p>
          </div>
          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <p className="text-xs font-medium text-stone-500">Today Gross Sales</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-stone-950 mt-1">
              {formatPKR(dailyTotals.expectedCash + dailyTotals.digitalTotal)}
            </p>
          </div>
        </div>

        {/* Sub-nav Tabs */}
        <div className="flex items-center gap-2 border-b border-stone-200 pb-3 overflow-x-auto">
          {(
            [
              ['orders', 'Incoming & Queue', Truck],
              ['dispatch', 'Smart Dispatch & Staff', Users],
              ['inventory', 'Stock & Wastage', Package],
              ['closing', 'Cash Closing & Expenses', DollarSign],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold whitespace-nowrap shrink-0 ${
                tab === id
                  ? 'bg-stone-900 text-white'
                  : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {tab === 'orders' && (
          <div className="space-y-4">
            {branchOrders.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-8 text-center text-sm text-stone-500">
                No orders for {branch.name} yet.
              </div>
            ) : (
              branchOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono font-bold text-base text-stone-950">
                        {ord.orderNumber}
                      </span>
                      <StatusLabel status={ord.status} />
                      <span className="text-xs font-medium text-stone-500">
                        {ord.orderType} · {ord.paymentMethod} ({ord.paymentStatus.replace(/_/g, ' ')})
                      </span>
                    </div>
                    <p className="text-sm text-stone-800">
                      {ord.customerName || 'Guest'} ·{' '}
                      {ord.items.map((i) => `${i.quantity}x ${i.productName}`).join(', ')}
                    </p>
                    {ord.deliveryAddress && (
                      <p className="text-xs text-stone-500">{ord.deliveryAddress}</p>
                    )}
                    {ord.paymentReference && (
                      <div className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded bg-amber-50 border border-amber-200 text-xs text-amber-950">
                        <span className="font-semibold">{ord.paymentMethod} TID:</span>
                        <span className="font-mono font-bold">{ord.paymentReference}</span>
                        {ord.paymentSenderPhone && <span>from {ord.paymentSenderPhone}</span>}
                      </div>
                    )}
                    {ord.rejectionReason && (
                      <p className="text-xs text-red-700 font-medium">
                        Rejected: {ord.rejectionReason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono tabular-nums font-bold text-base text-stone-950 mr-2">
                      {formatPKR(ord.totalAmount)}
                    </span>

                    {ord.paymentStatus === 'PENDING_VERIFICATION' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void verifyWalletPayment(ord, true)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Verify {ord.paymentMethod} Paid</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void verifyWalletPayment(ord, false)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-amber-400 text-amber-900 hover:bg-amber-50 text-xs font-semibold"
                        >
                          <span>Invalid TID</span>
                        </button>
                      </>
                    )}

                    {ord.status === 'NEW' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void changeOrderStatus({
                              order: ord,
                              toStatus: 'BRANCH_ACCEPTED',
                              reason: 'Accepted by branch manager',
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectModalOrder(ord);
                            setRejectReason('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {ord.status === 'BRANCH_ACCEPTED' && (
                      <button
                        type="button"
                        onClick={() =>
                          void changeOrderStatus({
                            order: ord,
                            toStatus: 'KITCHEN_QUEUED',
                            reason: 'Sent to KDS & recipe inventory deducted',
                          })
                        }
                        className="px-3 py-2 rounded-md bg-[#E85D04] text-white text-xs font-semibold"
                      >
                        Send to Kitchen Queue
                      </button>
                    )}

                    {ord.status === 'READY' && ord.orderType === 'DELIVERY' && (
                      <button
                        type="button"
                        onClick={() =>
                          void changeOrderStatus({
                            order: ord,
                            toStatus: 'OUT_FOR_DELIVERY',
                            reason: 'Rider dispatched from branch pass',
                          })
                        }
                        className="px-3 py-2 rounded-md bg-blue-600 text-white text-xs font-semibold"
                      >
                        Dispatch Rider
                      </button>
                    )}

                    {ord.status === 'READY_FOR_PICKUP' && ord.orderType === 'PICKUP' && (
                      <button
                        type="button"
                        onClick={() =>
                          void changeOrderStatus({
                            order: ord,
                            toStatus: 'COLLECTED',
                            codCollected: ord.paymentMethod === 'COD' ? ord.totalAmount : undefined,
                            reason: 'Customer collected at counter',
                          })
                        }
                        className="px-3 py-2 rounded-md bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Mark Collected
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'dispatch' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-stone-950">
                  Smart Assignment &amp; Manual Overrides
                </h2>
                {branchOrders
                  .filter((o) => !['DELIVERED', 'COLLECTED', 'REJECTED', 'CANCELLED', 'REFUNDED'].includes(o.status))
                  .map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 rounded-lg border border-stone-200 space-y-3 bg-stone-50/50"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-sm">{ord.orderNumber}</span>
                        <StatusLabel status={ord.status} />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-semibold uppercase text-stone-500">
                            Kitchen Station
                          </label>
                          <div className="flex gap-2">
                            <select
                              value={ord.kitchenWorkerId || ''}
                              onChange={(e) => {
                                const w = branchWorkers.find((x) => x.id === e.target.value);
                                if (w) {
                                  void assignOrderWorker({
                                    order: ord,
                                    worker: w,
                                    assignmentType: 'KITCHEN',
                                    reason: 'Manual manager override',
                                  });
                                }
                              }}
                              className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded"
                            >
                              <option value="">Select Chef...</option>
                              {branchWorkers
                                .filter((w) => w.role === 'kitchen_staff')
                                .map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.fullName} ({w.activeTaskCount} active)
                                  </option>
                                ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleRunSmartAssign(ord, 'KITCHEN')}
                              className="px-2.5 py-1.5 rounded bg-stone-900 text-white text-xs font-semibold shrink-0"
                            >
                              Auto
                            </button>
                          </div>
                        </div>

                        {ord.orderType === 'DELIVERY' && (
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-semibold uppercase text-stone-500">
                              Delivery Rider
                            </label>
                            <div className="flex gap-2">
                              <select
                                value={ord.riderId || ''}
                                onChange={(e) => {
                                  const w = branchWorkers.find((x) => x.id === e.target.value);
                                  if (w) {
                                    void assignOrderWorker({
                                      order: ord,
                                      worker: w,
                                      assignmentType: 'RIDER',
                                      reason: 'Manual manager override',
                                    });
                                  }
                                }}
                                className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded"
                              >
                                <option value="">Select Rider...</option>
                                {branchWorkers
                                  .filter((w) => w.role === 'rider')
                                  .map((w) => (
                                    <option key={w.id} value={w.id}>
                                      {w.fullName} ({w.activeTaskCount} active)
                                    </option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => void handleRunSmartAssign(ord, 'RIDER')}
                                className="px-2.5 py-1.5 rounded bg-[#E85D04] text-white text-xs font-semibold shrink-0"
                              >
                                Auto
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                <h2 className="font-display text-lg font-bold text-stone-950">
                  Branch Roster &amp; Availability
                </h2>
                <div className="divide-y divide-stone-100">
                  {branchWorkers.map((w) => (
                    <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{w.fullName}</p>
                        <p className="text-xs text-stone-500">
                          {w.role.replace(/_/g, ' ')} · {w.activeTaskCount} active tasks
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void saveWorker({ ...w, isAvailable: !w.isAvailable })}
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          w.isAvailable
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {w.isAvailable ? 'Available' : 'Offline'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <DeliveryCoverageAndTrackingMap
                mapsApiKey={mapsApiKey}
                branch={branch}
                heightClass="h-60"
              />
            </div>
          </div>
        )}

        {tab === 'inventory' && (
          <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-stone-200 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-stone-950">
                  Branch Ingredient Stock
                </h2>
                <p className="text-xs text-stone-500">
                  Recipe quantities deduct automatically when orders enter KITCHEN_QUEUED.
                </p>
              </div>
              {lowStockItems.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-100 px-3 py-1 rounded">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {lowStockItems.length} item(s) below reorder point
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-stone-50 text-xs uppercase text-stone-500 border-b border-stone-200">
                  <tr>
                    <th className="px-5 py-3">Ingredient</th>
                    <th className="px-5 py-3">On Hand</th>
                    <th className="px-5 py-3">Reorder Point</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {inventoryItems.map((inv) => {
                    const isLow = inv.quantityOnHand <= inv.reorderPoint;
                    return (
                      <tr key={inv.id}>
                        <td className="px-5 py-3 font-medium text-stone-900">
                          {inv.ingredientName || inv.ingredientId}
                        </td>
                        <td className="px-5 py-3 font-mono tabular-nums">
                          {inv.quantityOnHand} {inv.unit}
                        </td>
                        <td className="px-5 py-3 font-mono tabular-nums text-stone-500">
                          {inv.reorderPoint} {inv.unit}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded ${
                              isLow
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {isLow ? 'LOW STOCK' : 'HEALTHY'}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setInvModal(inv);
                              setInvDelta('10');
                              setInvType('PURCHASE_RECEIPT');
                              setInvNotes('');
                            }}
                            className="text-xs font-semibold text-[#E85D04] hover:underline"
                          >
                            Restock / Log Wastage
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'closing' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-stone-950">
                Daily Cash &amp; COD Reconciliation Closing
              </h2>
              <div className="grid grid-cols-2 gap-3 text-sm bg-stone-50 border border-stone-200 rounded-lg p-4">
                <div>
                  <span className="text-xs text-stone-500 block">Expected COD Cash</span>
                  <span className="font-mono tabular-nums font-bold">
                    {formatPKR(dailyTotals.expectedCash)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Verified EasyPaisa / JazzCash</span>
                  <span className="font-mono tabular-nums font-bold">
                    {formatPKR(dailyTotals.digitalTotal)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Refunds Issued</span>
                  <span className="font-mono tabular-nums font-bold text-red-700">
                    -{formatPKR(dailyTotals.refundTotal)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-500 block">Branch Expenses</span>
                  <span className="font-mono tabular-nums font-bold text-amber-700">
                    -{formatPKR(dailyTotals.expensesTotal)}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    Counted Physical Cash in Drawer / Deposited (PKR)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={countedCashInput}
                    onChange={(e) => setCountedCashInput(e.target.value)}
                    placeholder={String(dailyTotals.expectedCash)}
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
                  />
                </div>
                <input
                  type="text"
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="Variance explanation or shift supervisor notes..."
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const counted = Number(countedCashInput || dailyTotals.expectedCash);
                    await closeBranchDay({
                      branchId: branch.id,
                      businessDate: new Date().toISOString().slice(0, 10),
                      expectedCash: dailyTotals.expectedCash,
                      countedCash: counted,
                      digitalTotal: dailyTotals.digitalTotal,
                      refundTotal: dailyTotals.refundTotal,
                      expensesTotal: dailyTotals.expensesTotal,
                      notes: closingNotes,
                    });
                    setClosingMessage(
                      `Branch closed for today. Variance: ${formatPKR(roundMoney(counted - dailyTotals.expectedCash))}`
                    );
                  }}
                  className="w-full py-2.5 rounded-md bg-stone-900 hover:bg-[#E85D04] text-white text-sm font-semibold"
                >
                  Submit Daily Closing Ledger
                </button>
                {closingMessage && (
                  <p className="text-xs font-semibold text-emerald-700">{closingMessage}</p>
                )}
              </div>

              <div className="pt-4 border-t border-stone-100 space-y-2">
                <p className="text-xs font-semibold uppercase text-stone-500">Recent Closings</p>
                {cashReconciliations
                  .filter((r) => r.branchId === branch.id)
                  .slice(0, 4)
                  .map((r) => (
                    <div key={r.id} className="flex justify-between text-xs py-1 border-b border-stone-100">
                      <span>{r.businessDate}</span>
                      <span className="font-mono tabular-nums">
                        Closing {formatPKR(r.closingBalance)} (Var {formatPKR(r.variance)})
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-stone-950">
                Record Branch Petty Cash / Expense
              </h2>
              <div className="space-y-3">
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                >
                  <option>Fresh Produce &amp; Spices</option>
                  <option>Packaging &amp; Chutney Cups</option>
                  <option>Rider Petrol Stipend</option>
                  <option>Gas / Cylinder &amp; Maintenance</option>
                </select>
                <input
                  type="text"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Receipt description..."
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                />
                <input
                  type="number"
                  step="1"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="Amount (Rs.)"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const amt = Number(expAmount);
                    if (!amt || amt <= 0) return;
                    await recordExpense({
                      branchId: branch.id,
                      category: expCategory,
                      description: expDesc || expCategory,
                      amount: amt,
                    });
                    setExpDesc('');
                    setExpAmount('');
                  }}
                  className="w-full py-2.5 rounded-md bg-[#E85D04] text-white text-sm font-semibold"
                >
                  Log Branch Expense
                </button>
              </div>

              <div className="pt-4 border-t border-stone-100 space-y-2">
                <p className="text-xs font-semibold uppercase text-stone-500">Logged Expenses</p>
                {branchExpenses
                  .filter((e) => e.branchId === branch.id)
                  .map((e) => (
                    <div key={e.id} className="flex justify-between text-xs py-1.5 border-b border-stone-100">
                      <span>
                        <strong>{e.category}</strong> · {e.description}
                      </span>
                      <span className="font-mono tabular-nums font-semibold">
                        {formatPKR(e.amount)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Reject Order {rejectModalOrder.orderNumber}
            </h2>
            <p className="text-xs text-stone-600">
              A clear rejection reason is required and recorded in the audit log.
            </p>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Fresh samosa batch frying / out of qeema stock"
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalOrder(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRejectSubmit()}
                className="px-4 py-2 rounded-md bg-red-600 text-white text-xs font-semibold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Adjustment Modal */}
      {invModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Adjust Stock: {invModal.ingredientName}
            </h2>
            <select
              value={invType}
              onChange={(e) =>
                setInvType(
                  e.target.value as 'PURCHASE_RECEIPT' | 'WASTAGE' | 'RECONCILIATION_ADJ'
                )
              }
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
            >
              <option value="PURCHASE_RECEIPT">Supplier Delivery Receipt (+)</option>
              <option value="WASTAGE">Spoilage / Wastage (-)</option>
              <option value="RECONCILIATION_ADJ">Physical Count Adjustment</option>
            </select>
            <input
              type="number"
              step="0.1"
              value={invDelta}
              onChange={(e) => setInvDelta(e.target.value)}
              placeholder="Quantity"
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md font-mono"
            />
            <input
              type="text"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
              placeholder="Invoice # or wastage note"
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInvModal(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const raw = Number(invDelta);
                  if (!raw) return;
                  const signedDelta = invType === 'WASTAGE' ? -Math.abs(raw) : raw;
                  await adjustInventory({
                    inventoryItem: invModal,
                    type: invType,
                    quantityDelta: signedDelta,
                    notes: invNotes || invType,
                  });
                  setInvModal(null);
                }}
                className="px-4 py-2 rounded-md bg-stone-900 text-white text-xs font-semibold"
              >
                Commit Ledger Entry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
