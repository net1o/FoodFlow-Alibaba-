import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Flame } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useFoodFlow } from '../context/FoodFlowContext.tsx';
import { StatusLabel } from '../components/StatusLabel.tsx';
import type { Order } from '../types/foodflow.ts';

function getOrderElapsedSeconds(order: Order, nowMs: number): number {
  const ts = order.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
  let createdMs = nowMs;
  if (ts && typeof ts.toMillis === 'function') {
    createdMs = ts.toMillis();
  } else if (ts && typeof ts.seconds === 'number') {
    createdMs = ts.seconds * 1000;
  }
  return Math.max(0, Math.floor((nowMs - createdMs) / 1000));
}

function formatMMSS(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const KDSPortal: React.FC = () => {
  const { role } = useAuth();
  const {
    branches,
    selectedBranchId,
    setSelectedBranchId,
    orders,
    workers,
    wsConnected,
    lastRealtimePulse,
    changeOrderStatus,
    toggleOrderItemComplete,
    reportOrderDelay,
  } = useFoodFlow();

  const [nowMs, setNowMs] = useState(Date.now());
  const [filterTab, setFilterTab] = useState<'ACTIVE' | 'QUEUED' | 'PREPARING' | 'READY'>('ACTIVE');
  const [delayTarget, setDelayTarget] = useState<Order | null>(null);
  const [delayReason, setDelayReason] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const kdsOrders = useMemo(() => {
    const relevantStatuses = ['NEW', 'BRANCH_ACCEPTED', 'KITCHEN_QUEUED', 'PREPARING', 'READY', 'READY_FOR_PICKUP'];
    return orders
      .filter((o) => o.branchId === selectedBranchId && relevantStatuses.includes(o.status))
      .filter((o) => {
        if (filterTab === 'QUEUED') return ['NEW', 'BRANCH_ACCEPTED', 'KITCHEN_QUEUED'].includes(o.status);
        if (filterTab === 'PREPARING') return o.status === 'PREPARING';
        if (filterTab === 'READY') return ['READY', 'READY_FOR_PICKUP'].includes(o.status);
        return true;
      })
      .sort((a, b) => {
        if (a.priority === 'HIGH' && b.priority !== 'HIGH') return -1;
        if (b.priority === 'HIGH' && a.priority !== 'HIGH') return 1;
        return a.orderNumber.localeCompare(b.orderNumber);
      });
  }, [orders, selectedBranchId, filterTab]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-zinc-950 text-zinc-100 p-4 sm:p-6 space-y-6">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-orange-500">
            Kitchen Display System ·{' '}
            {wsConnected ? 'Live WebSocket + Firestore Sync' : 'Firestore Realtime Sync Active'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Active Kitchen Prep Board
          </h1>
          {lastRealtimePulse && (
            <p className="text-xs text-zinc-400 mt-1 font-mono">Last event: {lastRealtimePulse}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {role === 'super_admin' && branches.length > 1 && (
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="px-3 py-2 text-sm bg-zinc-900 border border-zinc-700 rounded-md text-white"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex rounded-md bg-zinc-900 border border-zinc-800 p-1">
            {(['ACTIVE', 'QUEUED', 'PREPARING', 'READY'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTab(tab)}
                className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap ${
                  filterTab === tab ? 'bg-[#E85D04] text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {kdsOrders.length === 0 ? (
        <div className="max-w-7xl mx-auto bg-zinc-900 border border-zinc-800 rounded-xl p-12 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
          <p className="text-base font-semibold text-white">Kitchen queue is clear</p>
          <p className="text-sm text-zinc-400">
            New accepted tickets for this branch will appear instantaneously.
          </p>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {kdsOrders.map((order) => {
            const elapsedSec = getOrderElapsedSeconds(order, nowMs);
            const targetSec = (order.prepTimeMinutes || 15) * 60;
            const isOverdue = elapsedSec > targetSec && !['READY', 'READY_FOR_PICKUP'].includes(order.status);
            const assignedCook = workers.find((w) => w.id === order.kitchenWorkerId);

            return (
              <article
                key={order.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 bg-zinc-900 ${
                  isOverdue
                    ? 'border-red-500'
                    : order.priority === 'HIGH'
                    ? 'border-amber-500'
                    : 'border-zinc-800'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-lg font-bold text-white">
                          {order.orderNumber}
                        </span>
                        {order.priority === 'HIGH' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-amber-400">
                            <Flame className="w-3.5 h-3.5" /> Priority
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {order.orderType} · {assignedCook ? `Chef: ${assignedCook.fullName}` : 'Unassigned'}
                      </p>
                    </div>

                    <div className="text-right space-y-1">
                      <StatusLabel status={order.status} dark />
                      <div
                        className={`flex items-center justify-end gap-1 font-mono tabular-nums text-xs font-bold ${
                          isOverdue ? 'text-red-400' : 'text-zinc-300'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {formatMMSS(elapsedSec)} / {order.prepTimeMinutes || 15}m
                        </span>
                      </div>
                    </div>
                  </div>

                  {order.delayReason && (
                    <div className="p-2.5 rounded bg-amber-950/60 border border-amber-700/50 text-xs text-amber-200 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>Delayed: {order.delayReason}</span>
                    </div>
                  )}

                  {/* Item-level completion checkboxes */}
                  <ul className="divide-y divide-zinc-800">
                    {order.items.map((item, idx) => (
                      <li key={idx} className="py-2.5">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(item.completed)}
                            onChange={() => void toggleOrderItemComplete(order, idx)}
                            className="mt-1 w-4 h-4 accent-[#E85D04] rounded"
                          />
                          <div className={`flex-1 ${item.completed ? 'line-through opacity-50' : ''}`}>
                            <p className="text-sm font-semibold text-white">
                              {item.quantity}x {item.productName}
                            </p>
                            {item.variantName && (
                              <p className="text-xs text-zinc-400">{item.variantName}</p>
                            )}
                            {item.addonNames && item.addonNames.length > 0 && (
                              <p className="text-xs text-zinc-400">+ {item.addonNames.join(', ')}</p>
                            )}
                            {item.specialInstructions && (
                              <p className="text-xs text-orange-400 font-medium mt-0.5">
                                Note: {item.specialInstructions}
                              </p>
                            )}
                          </div>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action buttons */}
                <div className="pt-3 border-t border-zinc-800 flex flex-wrap gap-2">
                  {order.status === 'NEW' && (
                    <button
                      type="button"
                      onClick={() =>
                        void changeOrderStatus({ order, toStatus: 'BRANCH_ACCEPTED', reason: 'KDS Accepted' })
                      }
                      className="flex-1 py-2 px-3 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                    >
                      Accept Order
                    </button>
                  )}
                  {order.status === 'BRANCH_ACCEPTED' && (
                    <button
                      type="button"
                      onClick={() =>
                        void changeOrderStatus({ order, toStatus: 'KITCHEN_QUEUED', reason: 'Queued to station' })
                      }
                      className="flex-1 py-2 px-3 rounded-md bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold"
                    >
                      Queue Kitchen (Deduct Stock)
                    </button>
                  )}
                  {order.status === 'KITCHEN_QUEUED' && (
                    <button
                      type="button"
                      onClick={() =>
                        void changeOrderStatus({ order, toStatus: 'PREPARING', reason: 'Prep started' })
                      }
                      className="flex-1 py-2 px-3 rounded-md bg-[#E85D04] hover:bg-orange-500 text-white text-xs font-semibold"
                    >
                      Start Preparing
                    </button>
                  )}
                  {order.status === 'PREPARING' && (
                    <button
                      type="button"
                      onClick={() =>
                        void changeOrderStatus({
                          order,
                          toStatus: order.orderType === 'DELIVERY' ? 'READY' : 'READY_FOR_PICKUP',
                          reason: 'Plated and packed on pass',
                        })
                      }
                      className="flex-1 py-2 px-3 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                    >
                      {order.orderType === 'DELIVERY' ? 'Mark Ready for Rider' : 'Mark Ready for Pickup'}
                    </button>
                  )}
                  {['KITCHEN_QUEUED', 'PREPARING'].includes(order.status) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDelayTarget(order);
                        setDelayReason('');
                      }}
                      className="px-3 py-2 rounded-md border border-zinc-700 text-zinc-300 hover:bg-zinc-800 text-xs font-semibold"
                    >
                      Flag Delay
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {delayTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Report Delay for {delayTarget.orderNumber}
            </h2>
            <input
              type="text"
              value={delayReason}
              onChange={(e) => setDelayReason(e.target.value)}
              placeholder="e.g. Fresh dough batch finishing (+6 min)"
              className="w-full px-3 py-2 rounded-md bg-zinc-950 border border-zinc-700 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDelayTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!delayReason.trim()) return;
                  void reportOrderDelay(delayTarget, delayReason.trim());
                  setDelayTarget(null);
                }}
                className="px-4 py-2 rounded-md bg-amber-600 text-white text-xs font-semibold"
              >
                Submit Delay Alert
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
