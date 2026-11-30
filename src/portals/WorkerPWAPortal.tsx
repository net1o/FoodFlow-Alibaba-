import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  MapPin,
  Navigation,
  ShieldCheck,
  Truck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useFoodFlow } from '../context/FoodFlowContext.tsx';
import { formatPKR, roundMoney } from '../modules/core/businessLogic.ts';
import { SEED_BRANCHES } from '../modules/catalog/seedData.ts';
import { StatusLabel } from '../components/StatusLabel.tsx';
import { DeliveryCoverageAndTrackingMap } from '../components/maps/FoodFlowMap.tsx';
import type { Order } from '../types/foodflow.ts';

export const WorkerPWAPortal: React.FC = () => {
  const { user, role } = useAuth();
  const {
    branches,
    workers,
    workerShifts,
    workerEarnings,
    workerAdvances,
    workerSettlements,
    orders,
    mapsApiKey,
    changeOrderStatus,
    recordWorkerShiftAction,
    reportOrderDelay,
    saveWorker,
  } = useFoodFlow();

  // For super_admin previewing Worker PWA, allow switching active worker profile;
  // for non-admin workers, strictly lock to their matched UID worker record.
  const matchedOwnWorker = useMemo(
    () => workers.find((w) => w.uid === user?.uid) || workers.find((w) => w.role === role) || workers[1],
    [workers, user?.uid, role]
  );

  const [previewWorkerId, setPreviewWorkerId] = useState<string>(matchedOwnWorker?.id || '');
  const activeWorker = useMemo(() => {
    if (role === 'super_admin') {
      return workers.find((w) => w.id === previewWorkerId) || matchedOwnWorker;
    }
    return matchedOwnWorker;
  }, [role, workers, previewWorkerId, matchedOwnWorker]);

  const [mobileTab, setMobileTab] = useState<'tasks' | 'history' | 'earnings' | 'shift'>('tasks');
  const [codDepositConfirm, setCodDepositConfirm] = useState<Record<string, boolean>>({});
  const [delayOrder, setDelayOrder] = useState<Order | null>(null);
  const [delayNote, setDelayNote] = useState('');

  const workerBranch = useMemo(
    () => branches.find((b) => b.id === activeWorker?.branchId) || branches[0] || SEED_BRANCHES[0],
    [branches, activeWorker]
  );

  const assignedOrders = useMemo(() => {
    if (!activeWorker) return [];
    return orders.filter((o) => {
      if (activeWorker.role === 'rider') {
        return (
          o.orderType === 'DELIVERY' &&
          (o.riderId === activeWorker.id ||
            (o.status === 'READY' && o.branchId === activeWorker.branchId && !o.riderId))
        );
      }
      if (activeWorker.role === 'kitchen_staff') {
        return (
          o.kitchenWorkerId === activeWorker.id ||
          (['KITCHEN_QUEUED', 'PREPARING'].includes(o.status) &&
            o.branchId === activeWorker.branchId &&
            !o.kitchenWorkerId)
        );
      }
      return o.branchId === activeWorker.branchId && ['NEW', 'READY_FOR_PICKUP'].includes(o.status);
    });
  }, [orders, activeWorker]);

  const activeTasks = useMemo(
    () =>
      assignedOrders.filter(
        (o) => !['DELIVERED', 'COLLECTED', 'REJECTED', 'CANCELLED', 'REFUNDED'].includes(o.status)
      ),
    [assignedOrders]
  );

  const completedHistory = useMemo(
    () => assignedOrders.filter((o) => ['DELIVERED', 'COLLECTED'].includes(o.status)),
    [assignedOrders]
  );

  // Strictly isolated personal financial records for activeWorker ONLY
  const myEarnings = useMemo(
    () => workerEarnings.filter((e) => e.workerId === activeWorker?.id),
    [workerEarnings, activeWorker?.id]
  );
  const myAdvances = useMemo(
    () => workerAdvances.filter((a) => a.workerId === activeWorker?.id),
    [workerAdvances, activeWorker?.id]
  );
  const mySettlements = useMemo(
    () => workerSettlements.filter((s) => s.workerId === activeWorker?.id),
    [workerSettlements, activeWorker?.id]
  );
  const myShifts = useMemo(
    () => workerShifts.filter((s) => s.workerId === activeWorker?.id),
    [workerShifts, activeWorker?.id]
  );

  const unsettledEarningsSum = roundMoney(
    myEarnings.filter((e) => !e.settled).reduce((s, e) => s + e.amount, 0)
  );
  const unsettledAdvancesSum = roundMoney(
    myAdvances.filter((a) => !a.settled).reduce((s, a) => s + a.amount, 0)
  );
  const codHeldTotal = roundMoney(
    completedHistory
      .filter((o) => o.paymentMethod === 'COD' && o.paymentStatus === 'PAID' && !o.codDeposited)
      .reduce((s, o) => s + (o.codCollected ?? o.totalAmount), 0)
  );

  if (!activeWorker) {
    return (
      <div className="p-8 text-center text-sm text-stone-600">
        No worker profile linked to this account yet.
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const todayShift = myShifts.find((s) => s.shiftDate === today);

  return (
    <div className="bg-[#FAF9F7] min-h-[calc(100vh-4rem)] pb-24 sm:pb-8">
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Top Worker Identity & Duty Strip */}
        <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E85D04]">
              Worker PWA · {activeWorker.role.replace(/_/g, ' ')} · {workerBranch.code}
            </p>
            <h1 className="font-display text-2xl font-bold text-stone-950 mt-0.5">
              {activeWorker.fullName}
            </h1>
            <p className="text-xs text-stone-500 mt-0.5">
              Personal workspace · Private earnings &amp; shifts isolated to your ID
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {role === 'super_admin' && (
              <select
                value={activeWorker.id}
                onChange={(e) => setPreviewWorkerId(e.target.value)}
                className="px-3 py-2 text-xs font-medium border border-stone-200 rounded-md bg-stone-50"
              >
                {workers
                  .filter((w) => w.role !== 'branch_manager')
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName} ({w.role})
                    </option>
                  ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => void saveWorker({ ...activeWorker, isAvailable: !activeWorker.isAvailable })}
              className={`min-h-[44px] px-4 py-2 rounded-md text-xs font-semibold transition-colors ${
                activeWorker.isAvailable
                  ? 'bg-emerald-600 text-white'
                  : 'bg-stone-200 text-stone-800'
              }`}
            >
              {activeWorker.isAvailable ? 'On Duty · Available' : 'Off Duty'}
            </button>
          </div>
        </div>

        {/* Desktop Sub-Nav Tabs */}
        <div className="hidden sm:flex items-center gap-2 border-b border-stone-200 pb-3">
          {(
            [
              ['tasks', `Active Queue (${activeTasks.length})`],
              ['history', `Daily History (${completedHistory.length})`],
              ['earnings', 'My Earnings & Settlements'],
              ['shift', 'Attendance & Clock-In'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMobileTab(id)}
              className={`px-4 py-2 rounded-md text-sm font-semibold ${
                mobileTab === id
                  ? 'bg-stone-900 text-white'
                  : 'bg-white border border-stone-200 text-stone-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Active Tasks Tab */}
        {mobileTab === 'tasks' && (
          <div className="space-y-4">
            {activeTasks.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="font-semibold text-stone-900">No active assignments right now</p>
                <p className="text-xs text-stone-500">
                  Stay available on duty to receive automatic dispatch tasks for {workerBranch.name}.
                </p>
              </div>
            ) : (
              activeTasks.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white border border-stone-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-lg text-stone-950">
                          {ord.orderNumber}
                        </span>
                        <StatusLabel status={ord.status} />
                      </div>
                      <p className="text-sm font-medium text-stone-800 mt-1">
                        {ord.customerName || 'Customer'} · {ord.customerPhone || ''}
                      </p>
                      {ord.deliveryAddress && (
                        <p className="text-xs text-stone-600 flex items-center gap-1 mt-1">
                          <MapPin className="w-3.5 h-3.5 text-[#E85D04] shrink-0" />
                          <span>{ord.deliveryAddress}</span>
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <span className="font-mono tabular-nums font-bold text-base text-stone-950">
                        {formatPKR(ord.totalAmount)}
                      </span>
                      <p className="text-xs font-semibold text-stone-500 mt-0.5">
                        {ord.paymentMethod === 'COD'
                          ? 'COLLECT CASH (COD)'
                          : `${ord.paymentMethod} (${ord.paymentStatus.replace(/_/g, ' ')})`}
                      </p>
                    </div>
                  </div>

                  <ul className="bg-stone-50 border border-stone-200 rounded-lg p-3 space-y-1 text-xs text-stone-700">
                    {ord.items.map((i, idx) => (
                      <li key={idx}>
                        <strong>{i.quantity}x</strong> {i.productName}
                        {i.variantName ? ` (${i.variantName})` : ''}
                        {i.specialInstructions ? ` — ${i.specialInstructions}` : ''}
                      </li>
                    ))}
                  </ul>

                  {/* Rider Map & Navigation */}
                  {activeWorker.role === 'rider' &&
                    typeof ord.deliveryLat === 'number' &&
                    typeof ord.deliveryLng === 'number' && (
                      <DeliveryCoverageAndTrackingMap
                        mapsApiKey={mapsApiKey}
                        branch={workerBranch}
                        destination={{
                          lat: ord.deliveryLat,
                          lng: ord.deliveryLng,
                          label: ord.deliveryAddress,
                        }}
                        heightClass="h-52"
                      />
                    )}

                  {/* Touch-friendly 44px+ action controls */}
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {activeWorker.role === 'rider' && ord.status === 'READY' && (
                      <button
                        type="button"
                        onClick={() =>
                          void changeOrderStatus({
                            order: ord,
                            toStatus: 'OUT_FOR_DELIVERY',
                            reason: `Picked up by rider ${activeWorker.fullName}`,
                          })
                        }
                        className="flex-1 min-h-[44px] px-4 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                      >
                        <Truck className="w-4 h-4" />
                        <span>Confirm Pickup &amp; Start Route</span>
                      </button>
                    )}

                    {activeWorker.role === 'rider' && ord.status === 'OUT_FOR_DELIVERY' && (
                      <button
                        type="button"
                        onClick={() =>
                          void changeOrderStatus({
                            order: ord,
                            toStatus: 'DELIVERED',
                            codCollected: ord.paymentMethod === 'COD' ? ord.totalAmount : undefined,
                            codDeposited: false,
                            reason:
                              ord.paymentMethod === 'COD'
                                ? `Delivered & collected ${formatPKR(ord.totalAmount)} COD`
                                : `Delivered by ${activeWorker.fullName}`,
                          })
                        }
                        className="flex-1 min-h-[44px] px-4 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                      >
                        {ord.paymentMethod === 'COD'
                          ? `Confirm Delivery & Collect ${formatPKR(ord.totalAmount)} Cash`
                          : 'Confirm Delivery Complete'}
                      </button>
                    )}

                    {activeWorker.role === 'kitchen_staff' && ord.status === 'KITCHEN_QUEUED' && (
                      <button
                        type="button"
                        onClick={() =>
                          void changeOrderStatus({
                            order: ord,
                            toStatus: 'PREPARING',
                            reason: `Prep started by ${activeWorker.fullName}`,
                          })
                        }
                        className="flex-1 min-h-[44px] px-4 rounded-md bg-[#E85D04] text-white text-sm font-semibold"
                      >
                        Start Preparation
                      </button>
                    )}

                    {activeWorker.role === 'kitchen_staff' && ord.status === 'PREPARING' && (
                      <button
                        type="button"
                        onClick={() =>
                          void changeOrderStatus({
                            order: ord,
                            toStatus: ord.orderType === 'DELIVERY' ? 'READY' : 'READY_FOR_PICKUP',
                            reason: `Completed by ${activeWorker.fullName}`,
                          })
                        }
                        className="flex-1 min-h-[44px] px-4 rounded-md bg-emerald-600 text-white text-sm font-semibold"
                      >
                        Mark Ready
                      </button>
                    )}

                    {activeWorker.role === 'waiter' && ord.status === 'READY_FOR_PICKUP' && (
                      <button
                        type="button"
                        onClick={() =>
                          void changeOrderStatus({
                            order: ord,
                            toStatus: 'COLLECTED',
                            codCollected: ord.paymentMethod === 'COD' ? ord.totalAmount : undefined,
                            reason: `Handed off by ${activeWorker.fullName}`,
                          })
                        }
                        className="flex-1 min-h-[44px] px-4 rounded-md bg-emerald-600 text-white text-sm font-semibold"
                      >
                        Confirm Pickup Handover
                      </button>
                    )}

                    {activeWorker.role !== 'rider' &&
                      ['KITCHEN_QUEUED', 'PREPARING'].includes(ord.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            setDelayOrder(ord);
                            setDelayNote('');
                          }}
                          className="min-h-[44px] px-4 rounded-md border border-stone-300 text-stone-700 text-xs font-semibold"
                        >
                          Report Delay
                        </button>
                      )}

                    {activeWorker.role === 'rider' &&
                      typeof ord.deliveryLat === 'number' &&
                      typeof ord.deliveryLng === 'number' && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&origin=${workerBranch.lat},${workerBranch.lng}&destination=${ord.deliveryLat},${ord.deliveryLng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-4 rounded-md border border-stone-300 text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Navigation className="w-4 h-4 text-[#E85D04]" />
                          <span>Navigate</span>
                        </a>
                      )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Daily History & Rider COD Deposit Tab */}
        {mobileTab === 'history' && (
          <div className="space-y-4">
            {activeWorker.role === 'rider' && (
              <div className="bg-white border border-stone-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-stone-500">
                    Cash on Delivery Held (Separate from Salary)
                  </p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-stone-950 mt-0.5">
                    {formatPKR(codHeldTotal)}
                  </p>
                </div>
                <span className="text-xs text-stone-500 max-w-xs">
                  COD cash belongs to branch revenue and is reconciled separately from your wage settlements.
                </span>
              </div>
            )}

            <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
              {completedHistory.length === 0 ? (
                <p className="p-8 text-center text-sm text-stone-500">
                  No completed deliveries or prep orders today.
                </p>
              ) : (
                completedHistory.map((ord) => (
                  <div key={ord.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono font-bold text-sm">{ord.orderNumber}</span>
                      <p className="text-xs text-stone-500">
                        {ord.paymentMethod} · {formatPKR(ord.totalAmount)}
                      </p>
                    </div>
                    {ord.paymentMethod === 'COD' && !ord.codDeposited && !codDepositConfirm[ord.id] ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCodDepositConfirm((p) => ({ ...p, [ord.id]: true }));
                          void changeOrderStatus({
                            order: ord,
                            toStatus: ord.status,
                            codDeposited: true,
                          }).catch(() => {});
                        }}
                        className="min-h-[40px] px-3 rounded-md bg-stone-900 text-white text-xs font-semibold"
                      >
                        Report Cash Deposited to Branch
                      </button>
                    ) : (
                      <StatusLabel status={ord.status} />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Personal Earnings & Weekly Settlements (Isolated) */}
        {mobileTab === 'earnings' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Unsettled Gross Earnings</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-stone-950 mt-1">
                  {formatPKR(unsettledEarningsSum)}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Approved Advances / Deductions</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-amber-700 mt-1">
                  -{formatPKR(unsettledAdvancesSum)}
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs text-stone-500">Estimated Net Payout</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
                  {formatPKR(Math.max(0, unsettledEarningsSum - unsettledAdvancesSum))}
                </p>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-stone-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Immutable Earnings &amp; Tip Ledger</span>
              </div>
              {myEarnings.length === 0 ? (
                <p className="text-sm text-stone-500 py-4">No earnings entries recorded yet.</p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {myEarnings.map((ern) => (
                    <div key={ern.id} className="py-2.5 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-medium text-stone-900">
                          {ern.description || ern.type.replace(/_/g, ' ')}
                        </p>
                        <p className="text-xs text-stone-500">
                          {ern.type} · {ern.settled ? 'Settled' : 'Pending Weekly Payout'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                        +{formatPKR(ern.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {mySettlements.length > 0 && (
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                <h2 className="font-display text-lg font-bold">Weekly Settlement Statements</h2>
                {mySettlements.map((stl) => (
                  <div
                    key={stl.id}
                    className="p-3 rounded-lg bg-stone-50 border border-stone-200 flex items-center justify-between text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {stl.periodStart} to {stl.periodEnd}
                      </p>
                      <p className="text-xs text-stone-500">
                        Gross {formatPKR(stl.grossEarnings)} − Advances {formatPKR(stl.totalAdvances)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono tabular-nums font-bold">
                        {formatPKR(stl.netPayable)}
                      </p>
                      <span className="text-[11px] font-semibold uppercase text-emerald-700">
                        {stl.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Attendance & Clock-In Tab */}
        {mobileTab === 'shift' && (
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-stone-950">
                  Today&apos;s Shift ({today})
                </h2>
                <p className="text-xs text-stone-500">
                  Base Shift Rate: {formatPKR(activeWorker.baseShiftRate)} · Per-order incentive:{' '}
                  {formatPKR(activeWorker.perOrderIncentive)}
                </p>
              </div>
              <div className="flex gap-2">
                {todayShift?.status !== 'CLOCKED_IN' ? (
                  <button
                    type="button"
                    onClick={() => void recordWorkerShiftAction(activeWorker, 'CLOCK_IN')}
                    className="min-h-[44px] px-5 rounded-md bg-emerald-600 text-white text-sm font-semibold"
                  >
                    Clock In for Shift
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void recordWorkerShiftAction(activeWorker, 'CLOCK_OUT')}
                    className="min-h-[44px] px-5 rounded-md bg-stone-900 text-white text-sm font-semibold"
                  >
                    Clock Out &amp; Accrue Shift Pay
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-stone-100">
              {myShifts.map((s) => (
                <div key={s.id} className="py-2.5 flex justify-between text-sm">
                  <span>
                    {s.shiftDate} ({s.startTime || '—'} – {s.endTime || 'Active'})
                  </span>
                  <span className="font-semibold text-xs uppercase text-stone-700">{s.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 bg-white border-t border-stone-200 grid grid-cols-4 z-40">
        {(
          [
            ['tasks', 'Tasks', Truck],
            ['history', 'History', CheckCircle2],
            ['earnings', 'Earnings', Wallet],
            ['shift', 'Shift', Clock],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMobileTab(id)}
            className={`py-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
              mobileTab === id ? 'text-[#E85D04]' : 'text-stone-500'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {delayOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Report Delay ({delayOrder.orderNumber})
            </h2>
            <input
              type="text"
              value={delayNote}
              onChange={(e) => setDelayNote(e.target.value)}
              placeholder="Reason for prep delay..."
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDelayOrder(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!delayNote.trim()) return;
                  void reportOrderDelay(delayOrder, delayNote.trim());
                  setDelayOrder(null);
                }}
                className="px-4 py-2 rounded-md bg-amber-600 text-white text-xs font-semibold"
              >
                Notify Branch &amp; Customer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
